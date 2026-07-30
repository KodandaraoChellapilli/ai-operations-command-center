from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.document import Document
from app.models.user import User
from app.schemas.document import DocumentStatus
from app.services.rag_service import RagService

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}
ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
}


class DocumentService:
    def __init__(self, db: Session):
        self.db = db
        self.storage_root = Path(settings.documents_storage_path)

    def upload(self, user: User, file: UploadFile) -> Document:
        if file.filename is None:
            raise ValueError("File name is required.")

        extension = Path(file.filename).suffix.lower()
        if extension not in ALLOWED_EXTENSIONS:
            raise ValueError("Unsupported file type. Allowed: PDF, DOCX, TXT.")

        content_type = file.content_type or ""
        if content_type and content_type not in ALLOWED_CONTENT_TYPES:
            raise ValueError("Invalid content type for selected file.")

        organization_dir = self.storage_root / str(user.organization_id)
        organization_dir.mkdir(parents=True, exist_ok=True)

        stored_filename = f"{uuid4().hex}{extension}"
        target_path = organization_dir / stored_filename

        bytes_written = 0
        with target_path.open("wb") as destination:
            while True:
                chunk = file.file.read(1024 * 1024)
                if not chunk:
                    break
                bytes_written += len(chunk)
                if bytes_written > settings.max_upload_size_bytes:
                    destination.close()
                    target_path.unlink(missing_ok=True)
                    raise ValueError(
                        f"File exceeds maximum size of {settings.max_upload_size_bytes // (1024 * 1024)} MB."
                    )
                destination.write(chunk)

        document = Document(
            filename=file.filename,
            company_id=user.organization_id,
            status=DocumentStatus.UPLOADED.value,
            storage_path=str(target_path.resolve()),
            content_type=content_type or self._guess_content_type(extension),
            file_size=bytes_written,
        )
        self.db.add(document)
        self.db.commit()
        self.db.refresh(document)

        rag_service = RagService(self.db)
        try:
            rag_service.index_document(document.id)
            self.db.refresh(document)
        except Exception:
            # Upload persists even if indexing fails so status can indicate failure.
            self.db.refresh(document)
        return document

    def list_documents(self, user: User) -> list[Document]:
        query = (
            select(Document)
            .where(
                Document.company_id == user.organization_id,
                Document.status != DocumentStatus.DELETED.value,
            )
            .order_by(desc(Document.created_at), desc(Document.id))
        )
        return list(self.db.scalars(query))

    def get_document(self, user: User, document_id: int) -> Document:
        document = self.db.get(Document, document_id)
        if document is None or document.company_id != user.organization_id:
            raise LookupError("Document not found.")
        if document.status == DocumentStatus.DELETED.value:
            raise LookupError("Document has been deleted.")
        return document

    def delete_document(self, user: User, document_id: int) -> None:
        document = self.get_document(user, document_id)

        file_path = Path(document.storage_path)
        if file_path.exists():
            file_path.unlink()

        document.status = DocumentStatus.DELETED.value
        self.db.add(document)
        self.db.commit()

    @staticmethod
    def _guess_content_type(extension: str) -> str:
        if extension == ".pdf":
            return "application/pdf"
        if extension == ".docx":
            return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        return "text/plain"
