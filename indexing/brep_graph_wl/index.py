"""JSON index: WL key -> list of library entries. Files stay where they are."""
import json, os, time
from brep_graph import graph, wl_key, exact_same, SCHEMA_VERSION


class Index:
    def __init__(self, path):
        self.path = path
        self.data = {'schema': SCHEMA_VERSION, 'keys': {}, 'parts': {}}
        if os.path.exists(path):
            self.data = json.load(open(path))

    def save(self):
        json.dump(self.data, open(self.path, 'w'), indent=1, ensure_ascii=False)

    def add(self, part_id, shape, cad_path, drawing_path=None, extra=None, unify=True):
        """Add or update one part. Re-adding an id replaces its entry."""
        self.remove(part_id)
        G = graph(shape, unify=unify)
        k = wl_key(G)
        self.data['parts'][part_id] = dict(key=k, cad=cad_path, drawing=drawing_path, faces=G.number_of_nodes(),
                                           adj=G.number_of_edges(), unify=unify, extra=extra or {},
                                           added=time.strftime('%Y-%m-%dT%H:%M:%S'))
        self.data['keys'].setdefault(k, []).append(part_id)
        return k

    def remove(self, part_id):
        p = self.data['parts'].pop(part_id, None)
        if p:
            ids = self.data['keys'][p['key']]
            ids.remove(part_id)
            if not ids:
                del self.data['keys'][p['key']]

    def candidates(self, shape, unify=True):
        G = graph(shape, unify=unify)
        return wl_key(G), list(self.data['keys'].get(wl_key(G), [])), G

    def rebuild(self, loader):
        """loader(cad_path) -> shape. Recomputes every key (e.g. after a schema change)."""
        old = self.data['parts']
        self.data = {'schema': SCHEMA_VERSION, 'keys': {}, 'parts': {}}
        for pid, p in old.items():
            self.add(pid, loader(p['cad']), p['cad'], p['drawing'], p['extra'], p['unify'])
