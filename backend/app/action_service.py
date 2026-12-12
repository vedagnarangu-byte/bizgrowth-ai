ALLOWED_TRANSITIONS = {
    "Proposed": ("Approved", "Rejected"),
    "Approved": ("In Progress",),
    "In Progress": ("Completed",),
    "Completed": (),
    "Rejected": (),
}


def validate_action_transition(current: str, new: str) -> bool:
    return new in ALLOWED_TRANSITIONS.get(current, ())
