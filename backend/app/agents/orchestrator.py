from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from app.services.rag_service import RagService

from .analytics_agent import AnalyticsAgent
from .knowledge_agent import KnowledgeAgent
from .state import AgentState
from .support_agent import CustomerSupportAgent
from .workflow_agent import WorkflowAgent


class AgentOrchestrator:
    def __init__(self, db: Session):
        self.db = db
        self.knowledge_agent = KnowledgeAgent(RagService(db))
        self.support_agent = CustomerSupportAgent()
        self.workflow_agent = WorkflowAgent()
        self.analytics_agent = AnalyticsAgent(db)
        self.graph = self._build_graph()

    def run(self, message: str, organization_id: int) -> AgentState:
        initial_state: AgentState = {"message": message, "organization_id": organization_id}
        return self.graph.invoke(initial_state)

    def _build_graph(self):
        graph_builder = StateGraph(AgentState)
        graph_builder.add_node("route", self._route_node)
        graph_builder.add_node("knowledge_agent", self.knowledge_agent.run)
        graph_builder.add_node("support_agent", self.support_agent.run)
        graph_builder.add_node("workflow_agent", self.workflow_agent.run)
        graph_builder.add_node("analytics_agent", self.analytics_agent.run)

        graph_builder.set_entry_point("route")
        graph_builder.add_conditional_edges(
            "route",
            self._select_edge,
            {
                "knowledge_agent": "knowledge_agent",
                "support_agent": "support_agent",
                "workflow_agent": "workflow_agent",
                "analytics_agent": "analytics_agent",
            },
        )

        graph_builder.add_edge("knowledge_agent", END)
        graph_builder.add_edge("support_agent", END)
        graph_builder.add_edge("workflow_agent", END)
        graph_builder.add_edge("analytics_agent", END)

        return graph_builder.compile()

    @staticmethod
    def _route_node(state: AgentState) -> AgentState:
        message = state["message"].lower()
        selected_agent = "knowledge_agent"

        if any(keyword in message for keyword in ["ticket", "customer", "support", "complaint", "issue"]):
            selected_agent = "support_agent"
        elif any(keyword in message for keyword in ["workflow", "automation", "process", "approval", "sequence"]):
            selected_agent = "workflow_agent"
        elif any(keyword in message for keyword in ["analytics", "metrics", "report", "kpi", "trend"]):
            selected_agent = "analytics_agent"

        return {"selected_agent": selected_agent}

    @staticmethod
    def _select_edge(state: AgentState) -> str:
        return state["selected_agent"]
