import os, sys, tempfile, pytest
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from tests.cases import SAME, DIFF, base, SPLIT_UNNORMALIZED, SPLIT_NORMALIZED
from brep_graph import graph, wl_key, exact_same
from index import Index

G0 = graph(base(), unify=True)


@pytest.mark.parametrize('name', list(SAME))
def test_same_body_same_key_and_iso(name):
    f, unify = SAME[name]; G = graph(f(), unify=unify)
    assert wl_key(G) == wl_key(G0) and exact_same(G, G0)


@pytest.mark.parametrize('name', list(DIFF))
def test_different_body_different_key(name):
    f, unify = DIFF[name]; G = graph(f(), unify=unify)
    assert wl_key(G) != wl_key(G0) and not exact_same(G, G0)


def test_split_brep_differs_without_normalization():
    """Same body, different B-Rep split: the key is a key of the split, not of the body."""
    f, unify = SPLIT_UNNORMALIZED[1]; G = graph(f(), unify=unify)
    assert G.number_of_nodes() != G0.number_of_nodes()
    assert wl_key(G) != wl_key(G0)


def test_split_brep_recovered_by_normalization():
    f, unify = SPLIT_NORMALIZED[1]; G = graph(f(), unify=unify)
    assert wl_key(G) == wl_key(G0) and exact_same(G, G0)


def test_index_add_query_update_rebuild():
    p = os.path.join(tempfile.mkdtemp(), 'idx.json'); ix = Index(p)
    k = ix.add('A-001', base(), 'lib/A-001.step', 'lib/A-001.pdf')
    ix.add('A-002', SAME['holes moved 4 mm'][0](), 'lib/A-002.step')
    ix.add('B-001', DIFF['no chamfers'][0](), 'lib/B-001.step')
    ix.save(); ix = Index(p)
    key, cands, _ = ix.candidates(SAME['mirrored'][0]())
    assert key == k and sorted(cands) == ['A-001', 'A-002']
    ix.add('A-002', DIFF['no chamfers'][0](), 'lib/A-002.step')          # update moves it
    assert ix.data['keys'][k] == ['A-001'] and len(ix.data['keys']) == 2
    shapes = {'lib/A-001.step': base(), 'lib/A-002.step': DIFF['no chamfers'][0](), 'lib/B-001.step': DIFF['no chamfers'][0]()}
    ix.rebuild(lambda path: shapes[path])
    assert ix.data['keys'][k] == ['A-001'] and len(ix.data['parts']) == 3
