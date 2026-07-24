from app.services.rag_service import RagService

from .state import AgentState


class KnowledgeAgent:
    def __init__(self, rag_service: RagService):
        self.rag_service = rag_service

    def run(self, state: AgentState) -> AgentState:
        organization_id = state["organization_id"]
        message = state["message"]
        results = self.rag_service.similarity_search(company_id=organization_id, query=message, top_k=3)

        if not results:
            return {
                "knowledge_summary": "No indexed documents matched this question.",
                "final_response": "I could not find relevant indexed company documents for this request.",
            }

        top_result = results[0]
        supporting_context = "\n".join(
            f"- {item.document_filename} (chunk {item.chunk_index}, score {item.score:.3f}): {item.chunk_text}"
            for item in results
        )
        response = (
            f"Based on your company documents, the closest answer is from `{top_result.document_filename}`:\n"
            f"{top_result.chunk_text}\n\nSupporting context:\n{supporting_context}"
        )
        return {"knowledge_summary": supporting_context, "final_response": response}
