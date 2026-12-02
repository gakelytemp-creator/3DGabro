"""Prints the experiment table (same as tests, human-readable)."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from tests.cases import SAME, DIFF, base
from brep_graph import graph, wl_key, exact_same
G0 = graph(base(), unify=True)
print('base', G0.number_of_nodes(), 'faces', wl_key(G0))
for title, group in (('same body', SAME), ('different body', DIFF)):
    print('--', title)
    for name, (f, unify) in group.items():
        G = graph(f(), unify=unify)
        print(f'{name:58s} faces {G.number_of_nodes():2d} key-eq {wl_key(G) == wl_key(G0)!s:5s} iso {exact_same(G, G0)}')
