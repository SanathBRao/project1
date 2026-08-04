"""
Dynamic 3-Intersection Green Corridor Router & Signal Preemption Calculator.
Computes sliding window [N, N+1, N+2] and generates green signal overrides for approaching direction.
"""
from typing import Dict, List, Optional, Tuple


class CorridorRouter:
    """
    Manages green corridor optimization and 3-intersection preemption windows (N, N+1, N+2).
    """

    def compute_3_intersection_window(
        self,
        current_junction_id: str,
        full_route_junction_ids: List[str],
    ) -> List[str]:
        """
        Identifies the current intersection N and the next TWO intersections (N+1, N+2) along the ambulance's path.
        Returns a list of up to 3 junction IDs.
        """
        if not full_route_junction_ids:
            return [current_junction_id]

        try:
            current_index = full_route_junction_ids.index(current_junction_id)
        except ValueError:
            # If current junction is not in route list, return current + first 2 in route
            current_index = 0
            if current_junction_id not in full_route_junction_ids:
                return [current_junction_id] + full_route_junction_ids[:2]

        window = full_route_junction_ids[current_index: current_index + 3]
        return window

    def generate_signal_preemption(
        self,
        junction_id: str,
        approach_direction: str,
        is_current_junction: bool = True,
    ) -> Dict[str, any]:
        """
        Generates signal states for an intersection in the green corridor window:
        - Approaching direction signal: GREEN
        - Conflicting direction signals: RED_HOLD
        """
        directions = ["NORTH", "EAST", "SOUTH", "WEST"]
        approach = approach_direction.upper()

        signal_states = {}
        for d in directions:
            if d == approach:
                signal_states[d] = "GREEN"
            else:
                signal_states[d] = "RED_HOLD"

        return {
            "junction_id": junction_id,
            "status": "ACTIVE_PREEMPTION",
            "is_current_junction": is_current_junction,
            "approach_direction": approach,
            "signal_states": signal_states,
            "min_green_hold_sec": 30 if is_current_junction else 45,
        }

    def compute_window_preemptions(
        self,
        current_junction_id: str,
        full_route_junction_ids: List[str],
        approach_directions: Optional[Dict[str, str]] = None,
    ) -> List[Dict[str, any]]:
        """
        Computes 3-intersection preemption window and returns signal configuration for N, N+1, and N+2.
        """
        window = self.compute_3_intersection_window(current_junction_id, full_route_junction_ids)
        approach_directions = approach_directions or {}

        preemptions = []
        for idx, j_id in enumerate(window):
            direction = approach_directions.get(j_id, "EAST")
            is_current = (idx == 0)
            preempt = self.generate_signal_preemption(j_id, direction, is_current_junction=is_current)
            preemptions.append(preempt)

        return preemptions


# Global singleton instance
corridor_router = CorridorRouter()
