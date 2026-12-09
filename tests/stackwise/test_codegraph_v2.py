from src.stackwise.analysis import retrieve
from src.stackwise.codegraph import source_graph


def test_import_and_call_edges():
    snap = {'sha':'pinned','files':{'app.py':'from helper import execute\ndef checkout():\n    return execute()','helper.py':'def execute():\n    return 42'}}
    assert (('app.py','checkout',2),('helper.py','execute',1),'calls') in source_graph(snap)
    assert (('app.py','',0),('helper.py','',0),'imports') in source_graph(snap)
    refs = retrieve(snap, 'checkout')
    assert any(r['path']=='helper.py' and r['retrieval']=='graph_neighbor' for r in refs)
    for r in refs:
        assert r['text']=='\n'.join(snap['files'][r['path']].splitlines()[r['start']-1:r['end']])
        assert r['sha']=='pinned'


def test_relative_import_and_shadowing():
    snap={'files':{'pkg/a.py':'from .b import run\ndef caller():\n    return run()\ndef shadow(run):\n    return run()', 'pkg/b.py':'def run():\n    return 1'}}
    edges=source_graph(snap)
    assert (('pkg/a.py','caller',2),('pkg/b.py','run',1),'calls') in edges
    assert not any(a[1]=='shadow' for a,b,k in edges)


def test_invalid_source_and_no_lexical_match():
    snap={'sha':'x','files':{'bad.py':'def broken(', 'a.py':'def alpha():\n    return 1'}}
    assert source_graph(snap)==[]
    assert retrieve(snap,'zzzznonexistent')==[]
    assert len(retrieve(snap,'alpha',1))==1
