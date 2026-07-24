from .state import AgentState


class CustomerSupportAgent:
    def run(self, state: AgentState) -> AgentState:
        message = state["message"].lower()
        priority = "medium"
        if "urgent" in message or "outage" in message or "blocked" in message:
            priority = "high"
        elif "minor" in message or "question" in message:
            priority = "low"

        suggested_steps = [
            "Acknowledge the customer issue and confirm understanding.",
            "Use relevant policy context to provide a compliant response.",
            "Escalate to operations owner if issue impact is high.",
        ]
        if state.get("knowledge_summary"):
            suggested_steps.insert(1, "Reference retrieved policy evidence before replying.")

        summary = f"Priority: {priority}. Steps: " + " ".join(suggested_steps)
        response = (
            f"Customer Support Agent assessment complete.\n"
            f"- Priority: {priority}\n"
            f"- Recommended actions:\n"
            + "\n".join(f"  - {step}" for step in suggested_steps)
        )
        return {"support_summary": summary, "final_response": response}
