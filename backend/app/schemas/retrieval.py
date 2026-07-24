from pydantic import BaseModel, Field


class RetrievalRequest(BaseModel):
    query: str = Field(min_length=2, max_length=4000)
    top_k: int = Field(default=5, ge=1, le=20)


class RetrievalResult(BaseModel):
    document_id: int
    document_filename: str
    chunk_index: int
    chunk_text: str
    score: float


class RetrievalResponse(BaseModel):
    query: str
    results: list[RetrievalResult]
