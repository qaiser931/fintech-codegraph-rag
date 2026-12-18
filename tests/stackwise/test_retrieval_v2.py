from src.stackwise.analysis import documents, retrieve, terms


def test_module_level_and_long_function_tail_are_searchable():
    source = 'DATABASE_TIMEOUT = 99\ndef handler():\n' + '    pass\n' * 75 + '    return unique_tail_marker\n'
    snapshot = {'sha': 'pinned', 'files': {'service.py': source}}
    for query, marker in [('database timeout', 'DATABASE_TIMEOUT'), ('unique tail marker', 'unique_tail_marker')]:
        refs = retrieve(snapshot, query)
        assert any(marker in r['text'] for r in refs)
        for r in refs:
            assert r['sha'] == 'pinned'
            assert r['text'] == '\n'.join(source.splitlines()[r['start']-1:r['end']])


def test_all_lines_covered_even_when_ast_has_symbols():
    source = 'import os\n\ndef handler():\n    return os.getcwd()\n\nCONFIG = 42\n'
    docs = documents({'sha': 'pinned', 'files': {'a.py': source}})
    assert {i for d in docs for i in range(d['start'], d['end']+1)} == set(range(1, len(source.splitlines())+1))


def test_identifier_tokens_and_nonpositive_limit():
    assert {'lookup_account', 'lookup', 'account'} <= set(terms('lookup_account'))
    assert {'user', 'account'} <= set(terms('userAccount'))
    assert retrieve({'sha': 'x', 'files': {'a.py': 'account = 1'}}, 'account', -1) == []


def test_function_questions_prefer_implementation_over_repeated_documentation():
    files = {"src/jobs.py": "def schedule_job():\n    return weekly_summary()",
             "docs/how.md": "Which function schedules the weekly summary? Cite the source file.",
             "tests/test_jobs.py": "def test_weekly_summary():\n    assert schedule_job()"}
    refs = retrieve({"sha": "abc", "files": files}, "Which function calls weekly summary? Cite the source file.")
    assert refs[0]["symbol"] == "schedule_job"


def test_insufficient_model_evidence_suppresses_unsupported_claims(monkeypatch):
    from src.stackwise import analysis
    snapshot = {"sha": "abc", "files": {"jobs.py": "def schedule_job():\n    pass"}}
    for sufficient in (False, None, "true", True):
        response = {"answer": "Example claim", "citations": ["C1"], "sufficient": sufficient}
        monkeypatch.setattr(analysis, "groq_json", lambda *args: (response, "complete"))
        result = analysis.answer(snapshot, "schedule_job")
        assert result["citations"][0]["path"] == "jobs.py"
        assert ("Example claim" in result["answer"]) == (sufficient is True)
        assert result["status"] == ("cited" if sufficient is True else "insufficient_evidence")
