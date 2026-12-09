"""Optional private, local embedding retrieval. No network or model downloads."""
import os
from functools import lru_cache
from threading import Lock

_lock = Lock()


@lru_cache(maxsize=1)
def _model(path):
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(path, local_files_only=True, trust_remote_code=False, device='cpu')


def semantic_scores(docs, question):
    """Return bounded cosine scores or None if no local model is configured/available."""
    path = os.getenv('STACKWISE_EMBEDDING_MODEL_PATH', '')
    if not path or not os.path.isdir(path) or not docs or len(docs) > 1500:
        return None
    try:
        with _lock:
            model = _model(path)
            vectors = model.encode([question[:1500]] + [
                (d['path'] + ' ' + d['symbol'] + '\n' + d['text'])[:4000] for d in docs
            ], batch_size=16, normalize_embeddings=True, show_progress_bar=False)
        return [float(v @ vectors[0]) for v in vectors[1:]]
    except Exception:
        # Optional model failures must not block the existing lexical retrieval.
        return None
