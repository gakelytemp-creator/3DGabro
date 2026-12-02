"""Test parts. bracket_A: 80x50x20 block, 2 through holes, 1 blind hole,
filleted pocket open to the top whose fillets touch the -Y side wall
tangentially (two knife edges, labelled v180L), 2 chamfered vertical edges on each X end."""
import cadquery as cq
W = cq.Workplane


def bracket_A(dx=0, pocket_y=0, mirror=False, rot=0, scale=1, through=False, fillet=True, chamfer=True):
    s = scale
    b = W('XY').box(80 * s, 50 * s, 20 * s)
    b = b.faces('>Z').workplane().pushPoints([(-25 * s + dx, 0), (25 * s + dx, 0)]).hole(10 * s)
    b = b.faces('>Z').workplane().center(0, 15 * s).hole(6 * s, None if through else 8 * s)
    pk = W('XY').box(30 * s, 12 * s, 10 * s).translate((0, (-19 + pocket_y) * s, 5 * s))
    if fillet:
        pk = pk.edges('|Z').fillet(3 * s)
    b = b.cut(pk)
    if chamfer:
        b = b.edges('|Z').edges('>X or <X').chamfer(2 * s)
    if mirror:
        b = b.mirror('YZ')
    if rot:
        b = b.rotate((0, 0, 0), (1, 1, 0), rot)
    return b


def bracket_A_other_recipe(clean=True):
    """Same body: two half-blocks unioned, holes as cut cylinders, pocket from a sketch."""
    L = W('XY').box(40, 50, 20).translate((-20, 0, 0))
    R = W('XY').box(40, 50, 20).translate((20, 0, 0))
    b = L.union(R, clean=clean)
    for x in (-25, 25):
        b = b.cut(W('XY').circle(5).extrude(30).translate((x, 0, -15)), clean=clean)
    b = b.cut(W('XY').circle(3).extrude(8).translate((0, 15, 2)), clean=clean)
    b = b.cut(W('XY').sketch().rect(30, 12).vertices().fillet(3).finalize().extrude(20).translate((0, -19, 0)), clean=clean)
    return b.edges('|Z').edges('>X or <X').chamfer(2)
