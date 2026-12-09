"""Conservative Python source graph; no execution or external dependencies."""
import ast
from collections import defaultdict
from pathlib import PurePosixPath


def source_graph(snapshot):
    """Return file imports and statically resolved same-module/imported calls.

    Unresolved, ambiguous and dynamic calls are deliberately omitted.
    Node keys are (path, symbol, start line); module nodes use line 0.
    """
    files = snapshot.get('files', {})
    modules = defaultdict(set)
    trees = {}
    definitions = defaultdict(lambda: defaultdict(list))
    edges = set()
    for path, source in sorted(files.items()):
        if not path.endswith('.py'):
            continue
        parts = list(PurePosixPath(path).with_suffix('').parts)
        if parts[-1] == '__init__':
            parts.pop()
        if parts:
            modules['.'.join(parts)].add(path)
            if parts[0] == 'src' and len(parts) > 1:
                modules['.'.join(parts[1:])].add(path)
        try:
            trees[path] = ast.parse(source)
        except (SyntaxError, RecursionError):
            continue
        for node in trees[path].body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                definitions[path][node.name].append((path, node.name, node.lineno))

    def module(name):
        candidates = modules.get(name, ())
        return next(iter(candidates)) if len(candidates) == 1 else None

    def symbol(path, name):
        candidates = definitions[path].get(name, ())
        return candidates[0] if len(candidates) == 1 else None

    for path, tree in trees.items():
        aliases = {}
        root = (path, '', 0)
        package = list(PurePosixPath(path).parts[:-1])
        for node in tree.body:
            if isinstance(node, ast.Import):
                for alias in node.names:
                    target = module(alias.name)
                    if target:
                        edges.add((root, (target, '', 0), 'imports'))
                        if alias.asname or '.' not in alias.name:
                            aliases[alias.asname or alias.name] = (target, None)
            elif isinstance(node, ast.ImportFrom):
                if node.level > len(package) + 1:
                    continue
                prefix = package[:len(package)-node.level+1] if node.level else []
                name = '.'.join(prefix + ([node.module] if node.module else []))
                target = module(name)
                for alias in node.names:
                    sub = module('.'.join(filter(None, (name, alias.name))))
                    if sub:
                        edges.add((root, (sub, '', 0), 'imports'))
                        aliases[alias.asname or alias.name] = (sub, None)
                    elif target:
                        edges.add((root, (target, '', 0), 'imports'))
                        aliases[alias.asname or alias.name] = (target, alias.name)
        for node in tree.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            caller = (path, node.name, node.lineno)
            # Avoid nested scopes and names shadowed by local bindings.
            shadowed = {n.id for n in ast.walk(node) if isinstance(n, ast.Name) and isinstance(n.ctx, (ast.Store, ast.Del))}
            shadowed.update(n.arg for n in ast.walk(node) if isinstance(n, ast.arg))
            pending = list(node.body)
            while pending:
                item = pending.pop()
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
                    continue
                if isinstance(item, ast.Call):
                    fn = item.func
                    dest = None
                    if isinstance(fn, ast.Name) and fn.id not in shadowed:
                        if fn.id in aliases:
                            p, s = aliases[fn.id]
                            dest = symbol(p, s) if s else None
                        else:
                            dest = symbol(path, fn.id)
                    elif isinstance(fn, ast.Attribute) and isinstance(fn.value, ast.Name) and fn.value.id not in shadowed:
                        p, s = aliases.get(fn.value.id, (None, None))
                        if p and not s:
                            dest = symbol(p, fn.attr)
                    if dest and dest != caller:
                        edges.add((caller, dest, 'calls'))
                pending.extend(ast.iter_child_nodes(item))
    return sorted(edges)


def related_documents(snapshot, docs, seeds):
    """One-hop expansion, with symbol edges preferred over file imports."""
    edges = source_graph(snapshot)
    by_path = defaultdict(list)
    for doc in docs:
        by_path[doc['path']].append(doc)
    result = {}
    for score, seed in seeds:
        for left, right, kind in edges:
            for origin, dest in ((left, right), (right, left)):
                if origin[0] != seed['path'] or (origin[2] and not (seed['start'] <= origin[2] <= seed['end'])):
                    continue
                candidates = by_path[dest[0]]
                if dest[2]:
                    candidates = [d for d in candidates if d['start'] == dest[2] and d['symbol'] == dest[1]]
                else:
                    candidates = sorted(candidates, key=lambda d: d['start'])[:1]
                for doc in candidates:
                    key = (doc['path'], doc['start'], doc['end'], doc['symbol'])
                    weight = score * (.45 if kind == 'calls' else .15)
                    if weight > result.get(key, (0, None))[0]:
                        result[key] = (weight, doc)
    return sorted(result.values(), key=lambda x: (-x[0], x[1]['path'], x[1]['start'], x[1]['symbol']))


def graph_view(snapshot, limit=250):
    """Bounded JSON graph for the authenticated dashboard; no code text."""
    edges = source_graph(snapshot)
    selected = edges[:limit]
    nodes = sorted({node for left, right, _ in selected for node in (left, right)})
    ids = {node: str(i) for i, node in enumerate(nodes)}
    return {'sha': snapshot.get('sha', ''), 'total_edges': len(edges),
            'truncated': len(edges) > limit,
            'nodes': [{'id': ids[node], 'path': node[0], 'symbol': node[1], 'line': node[2]} for node in nodes],
            'edges': [{'source': ids[left], 'target': ids[right], 'kind': kind} for left, right, kind in selected]}
