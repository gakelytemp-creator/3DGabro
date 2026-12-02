"""Structural face graph of a closed solid B-Rep, WL search key, exact check.

Graph (networkx.Graph): node = face, edge = adjacency of two faces.
Node attr 'a' = face class + boundary-loop signature (see GRAPH_SCHEMA.md).
Edge attr 'l' = sorted '+'-joined labels of all shared B-Rep edges.
No absolute dimensions enter 'a' or 'l'.
"""
import math
import networkx as nx
from OCP.BRepClass3d import BRepClass3d_SolidClassifier
from OCP.TopAbs import TopAbs_OUT
from OCP.gp import gp_Pnt
from OCP.BRepTools import BRepTools_WireExplorer
from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
import cadquery as cq

SCHEMA_VERSION = 1
FACE = {'PLANE': 'P', 'CYLINDER': 'C', 'CONE': 'K', 'SPHERE': 'S', 'TORUS': 'T',
        'BSPLINE': 'B', 'BEZIER': 'B', 'REVOLUTION': 'R', 'EXTRUSION': 'E', 'OFFSET': 'O'}
EDGE = {'LINE': 'L', 'CIRCLE': 'O', 'ELLIPSE': 'E', 'BSPLINE': 'B', 'BEZIER': 'B',
        'HYPERBOLA': 'H', 'PARABOLA': 'H', 'OFFSET': 'X'}
ANGLE_STEP = 15          # dihedral angle class, degrees


def _solid(shape):
    s = shape.val() if hasattr(shape, 'val') else shape
    return s


def normalize(shape):
    """Merge adjacent faces/edges lying on the same surface/curve (UnifySameDomain)."""
    s = _solid(shape)
    u = ShapeUpgrade_UnifySameDomain(s.wrapped, True, True, False)
    u.Build()
    return cq.Shape.cast(u.Shape())


def _cyc_min(seq):
    """Lexicographically smallest rotation of seq or of reversed seq."""
    if not seq:
        return ()
    cands = []
    for s in (list(seq), list(reversed(seq))):
        cands += [tuple(s[i:] + s[:i]) for i in range(len(s))]
    return min(cands)


def _loops(face):
    """Per wire: cyclic sequence of edge classes; outer wire flagged."""
    outer = face.outerWire()
    out = []
    for w in face.Wires():
        seq = []
        ex = BRepTools_WireExplorer(w.wrapped, face.wrapped)      # edges in traversal order
        while ex.More():
            seq.append(EDGE.get(cq.Edge(ex.Current()).geomType(), 'X'))
            ex.Next()
        out.append(('o' if w.isSame(outer) else 'i', ''.join(_cyc_min(seq))))
    outer_sig = [s for k, s in out if k == 'o']
    inner_sig = sorted(s for k, s in out if k == 'i')
    return outer_sig, inner_sig


def _is_out(cls, q):
    cls.Perform(gp_Pnt(q.x, q.y, q.z), 1e-7)
    return cls.State() == TopAbs_OUT


def _outward(cls, face, p, eps):
    """Face normal at p, forced to point out of the solid (kernel orientation flags are not trusted)."""
    # probe slightly inside the face, away from the edge, to avoid classifying on the edge itself
    c = face.Center(); inner = p + (c - p) * 0.02
    n = face.normalAt(inner)
    return n if _is_out(cls, inner + n * eps) else n * -1


def graph(shape, unify=False):
    s = normalize(shape) if unify else _solid(shape)
    faces = s.Faces()
    G = nx.Graph()
    G.graph.update(schema=SCHEMA_VERSION, n_edges=len(s.Edges()), n_vertices=len(s.Vertices()))
    for i, f in enumerate(faces):
        o, inn = _loops(f)
        G.add_node(i, a=f"{FACE.get(f.geomType(), 'X')}|{','.join(o)}|{','.join(inn)}")
    cls = BRepClass3d_SolidClassifier(s.wrapped)
    face_edges = [f.Edges() for f in faces]
    for e in s.Edges():
        fs = [i for i, fe in enumerate(face_edges) if any(e.isSame(x) for x in fe)]
        if len(fs) != 2:          # seam edge (same face twice) or non-manifold: not an adjacency
            continue
        a, b = fs
        p = e.positionAt(0.5)
        eps = 1e-3 * max(1.0, s.BoundingBox().DiagonalLength)
        n1, n2 = _outward(cls, faces[a], p, eps), _outward(cls, faces[b], p, eps)
        ang = round(math.degrees(n1.getAngle(n2)) / ANGLE_STEP) * ANGLE_STEP
        if ang == 0:
            kind = 's'            # tangent (smooth) transition
        else:
            kind = ('v' if _is_out(cls, p + (n1 + n2).normalized() * eps) else 'c') + str(ang)
        lab = kind + EDGE.get(e.geomType(), 'X')
        if G.has_edge(a, b):
            G[a][b]['l'] = '+'.join(sorted(G[a][b]['l'].split('+') + [lab]))
        else:
            G.add_edge(a, b, l=lab)
    return G


def wl_key(G, iterations=6):
    """Search key. Equal keys do NOT prove isomorphism."""
    return f"v{SCHEMA_VERSION}-" + nx.weisfeiler_lehman_graph_hash(
        G, node_attr='a', edge_attr='l', iterations=iterations)


def exact_same(G1, G2):
    """Labelled graph isomorphism on node attr 'a' and edge attr 'l'."""
    return nx.is_isomorphic(G1, G2, node_match=lambda x, y: x['a'] == y['a'],
                            edge_match=lambda x, y: x['l'] == y['l'])
