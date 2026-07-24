import re
from pathlib import Path

import numpy as np
from docx import Document as DocxDocument
from pypdf import PdfReader
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.document import Document
from app.schemas.document import DocumentStatus
from app.schemas.retrieval import RetrievalResult


class RagService:
    def __init__(self, db: Session):
        self.db = db
        self.embedding_dimensions = settings.embedding_dimensions

    def index_document(self, document_id: int) -> None:
        document = self.db.get(Document, document_id)
        if document is None:
            raise LookupError("Document not found.")

        document.status = DocumentStatus.PROCESSING.value
        self.db.add(document)
        self.db.commit()

        try:
            content = self._extract_text(Path(document.storage_path))
            chunks = self._chunk_text(content)
            embeddings = [self._embed_text(chunk) for chunk in chunks]

            if self._supports_pgvector():
                self._ensure_pgvector_schema()
                self.db.execute(text("DELETE FROM document_chunks WHERE document_id = :document_id"), {"document_id": document.id})

                for chunk_index, (chunk_text, embedding) in enumerate(zip(chunks, embeddings, strict=True)):
                    self.db.execute(
                        text(
                            """
                            INSERT INTO document_chunks (document_id, company_id, chunk_index, chunk_text, embedding)
                            VALUES (:document_id, :company_id, :chunk_index, :chunk_text, CAST(:embedding AS vector))
                            """
                        ),
                        {
                            "document_id": document.id,
                            "company_id": document.company_id,
                            "chunk_index": chunk_index,
                            "chunk_text": chunk_text,
                            "embedding": self._format_vector(embedding),
                        },
                    )
            else:
                self._ensure_fallback_schema()
                self.db.execute(
                    text("DELETE FROM document_chunks_fallback WHERE document_id = :document_id"),
                    {"document_id": document.id},
                )
                for chunk_index, (chunk_text, embedding) in enumerate(zip(chunks, embeddings, strict=True)):
                    self.db.execute(
                        text(
                            """
                            INSERT INTO document_chunks_fallback
                                (document_id, company_id, chunk_index, chunk_text, embedding_json)
                            VALUES (:document_id, :company_id, :chunk_index, :chunk_text, :embedding_json)
                            """
                        ),
                        {
                            "document_id": document.id,
                            "company_id": document.company_id,
                            "chunk_index": chunk_index,
                            "chunk_text": chunk_text,
                            "embedding_json": self._format_vector(embedding),
                        },
                    )

            document.status = DocumentStatus.INDEXED.value
            self.db.add(document)
            self.db.commit()
        except Exception:
            document.status = DocumentStatus.FAILED.value
            self.db.add(document)
            self.db.commit()
            raise

    def similarity_search(self, company_id: int, query: str, top_k: int) -> list[RetrievalResult]:
        query_embedding = self._embed_text(query)
        if self._supports_pgvector():
            self._ensure_pgvector_schema()
            rows = self.db.execute(
                text(
                    """
                    SELECT
                        dc.document_id,
                        d.filename AS document_filename,
                        dc.chunk_index,
                        dc.chunk_text,
                        (1 - (dc.embedding <=> CAST(:query_embedding AS vector))) AS score
                    FROM document_chunks dc
                    JOIN documents d ON d.id = dc.document_id
                    WHERE dc.company_id = :company_id
                      AND d.status = :indexed_status
                    ORDER BY dc.embedding <=> CAST(:query_embedding AS vector)
                    LIMIT :top_k
                    """
                ),
                {
                    "query_embedding": self._format_vector(query_embedding),
                    "company_id": company_id,
                    "indexed_status": DocumentStatus.INDEXED.value,
                    "top_k": top_k,
                },
            ).mappings()

            return [
                RetrievalResult(
                    document_id=row["document_id"],
                    document_filename=row["document_filename"],
                    chunk_index=row["chunk_index"],
                    chunk_text=row["chunk_text"],
                    score=float(row["score"]),
                )
                for row in rows
            ]

        self._ensure_fallback_schema()
        rows = self.db.execute(
            text(
                """
                SELECT
                    dcf.document_id,
                    d.filename AS document_filename,
                    dcf.chunk_index,
                    dcf.chunk_text,
                    dcf.embedding_json
                FROM document_chunks_fallback dcf
                JOIN documents d ON d.id = dcf.document_id
                WHERE dcf.company_id = :company_id
                  AND d.status = :indexed_status
                """
            ),
            {
                "company_id": company_id,
                "indexed_status": DocumentStatus.INDEXED.value,
            },
        ).mappings()

        scored_results: list[RetrievalResult] = []
        for row in rows:
            embedding = self._parse_vector(str(row["embedding_json"]))
            score = float(np.dot(query_embedding, embedding))
            scored_results.append(
                RetrievalResult(
                    document_id=row["document_id"],
                    document_filename=row["document_filename"],
                    chunk_index=row["chunk_index"],
                    chunk_text=row["chunk_text"],
                    score=score,
                )
            )
        scored_results.sort(key=lambda item: item.score, reverse=True)
        return scored_results[:top_k]

    def _extract_text(self, file_path: Path) -> str:
        extension = file_path.suffix.lower()
        if extension == ".txt":
            return file_path.read_text(encoding="utf-8", errors="ignore")
        if extension == ".pdf":
            pdf = PdfReader(str(file_path))
            return "\n".join((page.extract_text() or "") for page in pdf.pages)
        if extension == ".docx":
            doc = DocxDocument(str(file_path))
            return "\n".join(paragraph.text for paragraph in doc.paragraphs)
        raise ValueError("Unsupported file type for extraction.")

    def _chunk_text(self, text_content: str) -> list[str]:
        cleaned = re.sub(r"\s+", " ", text_content).strip()
        if not cleaned:
            return [" "]

        chunk_size = settings.chunk_size
        overlap = settings.chunk_overlap
        step = max(1, chunk_size - overlap)
        chunks: list[str] = []

        for start in range(0, len(cleaned), step):
            chunk = cleaned[start : start + chunk_size].strip()
            if chunk:
                chunks.append(chunk)
            if start + chunk_size >= len(cleaned):
                break
        return chunks or [" "]

    def _embed_text(self, text_content: str) -> np.ndarray:
        tokens = re.findall(r"[a-zA-Z0-9_]+", text_content.lower())
        vector = np.zeros(self.embedding_dimensions, dtype=np.float32)
        if not tokens:
            return vector

        for token in tokens:
            token_hash = hash(token)
            index = abs(token_hash) % self.embedding_dimensions
            sign = 1.0 if token_hash % 2 == 0 else -1.0
            vector[index] += sign

        norm = np.linalg.norm(vector)
        if norm > 0:
            vector = vector / norm
        return vector

    @staticmethod
    def _format_vector(vector: np.ndarray) -> str:
        return "[" + ",".join(f"{value:.6f}" for value in vector.tolist()) + "]"

    @staticmethod
    def _parse_vector(serialized: str) -> np.ndarray:
        values = serialized.strip().removeprefix("[").removesuffix("]")
        if not values:
            return np.array([], dtype=np.float32)
        vector = np.array([float(item) for item in values.split(",")], dtype=np.float32)
        norm = np.linalg.norm(vector)
        if norm > 0:
            vector = vector / norm
        return vector

    def _ensure_pgvector_schema(self) -> None:
        self.db.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        self.db.execute(
            text(
                f"""
                CREATE TABLE IF NOT EXISTS document_chunks (
                    id BIGSERIAL PRIMARY KEY,
                    document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    company_id BIGINT NOT NULL REFERENCES organizations(id),
                    chunk_index INT NOT NULL,
                    chunk_text TEXT NOT NULL,
                    embedding VECTOR({self.embedding_dimensions}) NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
        )
        self.db.execute(text("CREATE INDEX IF NOT EXISTS idx_document_chunks_company_id ON document_chunks(company_id)"))
        self.db.commit()

    def _ensure_fallback_schema(self) -> None:
        self.db.execute(
            text(
                """
                CREATE TABLE IF NOT EXISTS document_chunks_fallback (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    document_id INTEGER NOT NULL,
                    company_id INTEGER NOT NULL,
                    chunk_index INTEGER NOT NULL,
                    chunk_text TEXT NOT NULL,
                    embedding_json TEXT NOT NULL
                )
                """
            )
        )
        self.db.commit()

    def _supports_pgvector(self) -> bool:
        bind = self.db.get_bind()
        return bind is not None and bind.dialect.name == "postgresql"
