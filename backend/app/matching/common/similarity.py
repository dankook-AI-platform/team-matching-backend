def jaccard(a: frozenset[int], b: frozenset[int]) -> float:
    """sim(i, j) = |Fi ∩ Fj| / |Fi ∪ Fj|"""
    union = len(a | b)
    return len(a & b) / union if union else 1.0
