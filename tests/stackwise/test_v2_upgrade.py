from src.stackwise import analysis
from src.stackwise.codegraph import graph_view
from src.stackwise.security import redact


def test_semantic_fusion_and_fallback(monkeypatch):
    snapshot = {'sha': 'commit', 'files': {'a.txt': 'alpha', 'b.txt': 'payment gateway'}}
    monkeypatch.setattr(analysis, 'semantic_scores', lambda docs, q: [.1, .9])
    result = analysis.retrieve(snapshot, 'unrelated', 1)
    assert result[0]['path'] == 'b.txt'
    assert result[0]['retrieval'] == 'hybrid_rrf'
    monkeypatch.setattr(analysis, 'semantic_scores', lambda docs, q: None)
    assert analysis.retrieve(snapshot, 'alpha', 1)[0]['retrieval'] == 'lexical_bm25'


def test_graph_view_is_bounded_and_no_source_text():
    snapshot = {'sha': 'commit', 'files': {'a.py': 'def a():\n    return b()\ndef b():\n    return 1\n'}}
    result = graph_view(snapshot, 1)
    assert result['total_edges'] == 1
    assert len(result['edges']) == 1
    assert result['edges'][0]['kind'] == 'calls'
    assert all('text' not in n for n in result['nodes'])
    assert graph_view(snapshot, 0)['truncated']


def test_extra_secrets_and_payload():
    text = 'API_KEY=example-secret-value\nnext line\n'
    assert 'example-secret-value' not in redact(text)
    assert redact(text).count('\n') == text.count('\n')
    assert analysis._redact_payload({'nested': [text]})['nested'][0] == redact(text)
