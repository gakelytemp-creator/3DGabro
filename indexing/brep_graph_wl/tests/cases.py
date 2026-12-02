import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import cadquery as cq
from parts import bracket_A, bracket_A_other_recipe

base = bracket_A


def step_roundtrip():
    p = os.path.join(tempfile.mkdtemp(), 'a.step')
    cq.exporters.export(bracket_A(), p)
    return cq.importers.importStep(p)


# name -> (builder, unify)
SAME = {
    'other recipe (halves unioned, cylinders cut, sketch pocket)': (bracket_A_other_recipe, True),
    'rotated 37 deg about skew axis': (lambda: bracket_A(rot=37), True),
    'mirrored': (lambda: bracket_A(mirror=True), True),
    'scaled x1.5': (lambda: bracket_A(scale=1.5), True),
    'holes moved 4 mm': (lambda: bracket_A(dx=4), True),
    'STEP export + import': (step_roundtrip, True),
}
SPLIT_UNNORMALIZED = ('other recipe, union WITHOUT clean, no unify', (lambda: bracket_A_other_recipe(clean=False), False))
SPLIT_NORMALIZED = ('other recipe, union WITHOUT clean, then unify', (lambda: bracket_A_other_recipe(clean=False), True))
DIFF = {
    'blind hole made through': (lambda: bracket_A(through=True), True),
    'pocket without fillets': (lambda: bracket_A(fillet=False), True),
    'pocket shifted 6 mm out through side wall': (lambda: bracket_A(pocket_y=-6), True),
    'no chamfers': (lambda: bracket_A(chamfer=False), True),
}
