"use client"

import { useEffect, useState } from "react"
import { api } from "@/lib/stackwise/api"

type Graph = {
  sha: string
  total_edges: number
  truncated: boolean
  nodes: { id: string; path: string; symbol: string; line: number }[]
  edges: { source: string; target: string; kind: string }[]
}

const sample: Graph = {sha: 'sample', total_edges: 3, truncated: false, nodes: [{id:'route',path:'auth/routes.py',symbol:'get_account',line:7},{id:'fetch',path:'accounts/service.py',symbol:'fetch_account',line:1},{id:'db',path:'accounts/store.py',symbol:'load_account',line:1},{id:'client',path:'payments/client.py',symbol:'request',line:1}],edges:[{source:'route',target:'fetch',kind:'calls'},{source:'fetch',target:'db',kind:'calls'},{source:'route',target:'client',kind:'illustrative'}]}
export function CodeGraph({ repoId, demo = false }: { repoId: string; demo?: boolean }) {
  const [graph, setGraph] = useState<Graph | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(!demo)
  const [selected, setSelected] = useState("")
  const [filter, setFilter] = useState("")
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    if (demo) return
    const controller = new AbortController()
    api<Graph>(`repositories/${encodeURIComponent(repoId)}/graph`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setGraph(result)
          setError("")
          setSelected("")
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Graph unavailable")
          setGraph(null)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [repoId, demo])
  const effectiveGraph = demo ? sample : graph
  const effectiveError = demo ? "" : error
  const effectiveLoading = demo ? false : loading
  const nodes = effectiveGraph?.nodes ?? []
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const name = (id: string) => { const n = byId.get(id); return n ? `${n.path}${n.symbol ? `:${n.symbol}` : ""}` : id }
  const matches = nodes.filter((n) => name(n.id).toLowerCase().includes(filter.toLowerCase()))
  const edges = effectiveGraph?.edges.filter((e) => !selected || e.source === selected || e.target === selected) ?? []
  const visible = edges.filter((e) => !filter || name(e.source).toLowerCase().includes(filter.toLowerCase()) || name(e.target).toLowerCase().includes(filter.toLowerCase())).slice(0, 40)
  const graphIds = [...new Set([...(selected ? [selected] : []), ...visible.flatMap(e => [e.source,e.target])])].slice(0, 18)
  const drawnEdges = visible.filter(e => graphIds.includes(e.source) && graphIds.includes(e.target))
  const positions = new Map(graphIds.map((id,i) => [id,{x:300+220*Math.cos(2*Math.PI*i/graphIds.length),y:195+140*Math.sin(2*Math.PI*i/graphIds.length)}]))
  return <section className="sw-graph" aria-label="Repository code graph">
    <div className="sw-graph-heading"><div><h3>Repository relationships</h3><p>{demo ? "Illustrative graph — not derived from repository source." : "Static Python imports and calls · select a symbol to explore direct connections."}</p></div>{effectiveGraph && <span>{effectiveGraph.total_edges} edges</span>}</div>
    {effectiveLoading && <p role="status">Loading indexed relationships…</p>}
    {effectiveError && <p role="alert">{effectiveError}</p>}
    {effectiveGraph && <><div className="sw-graph-controls"><input aria-label="Filter graph symbols" placeholder="Filter by file or symbol" value={filter} onChange={(e) => { setFilter(e.target.value); setSelected("") }} /><select aria-label="Focus graph node" value={selected} onChange={(e) => setSelected(e.target.value)}><option value="">All relationships</option>{matches.map((n) => <option key={n.id} value={n.id}>{name(n.id)}</option>)}</select></div>
      <p className="sw-graph-meta">Indexed commit {effectiveGraph.sha.slice(0, 10)} · listing {visible.length} of {edges.length} relationships · drawing {drawnEdges.length}{effectiveGraph.truncated ? " · server sample limited to 250 edges" : ""}.</p>
      {!visible.length && <p>No matching static relationships. Dynamic calls and non-Python code are not represented.</p>}
      <div className="sw-v3-graph-tools"><button type="button" onClick={() => setZoom(z => Math.max(.75,z-.25))}>− Zoom</button><button type="button" onClick={() => setZoom(z => Math.min(2,z+.25))}>+ Zoom</button><button type="button" onClick={() => {setZoom(1);setSelected("");setFilter("")}}>Reset</button></div>
      {graphIds.length > 0 && <div className="sw-v3-graph-canvas"><svg role="group" aria-label="Interactive relationship network, up to 18 symbols" viewBox="0 0 600 390" style={{width:`${100*zoom}%`,minWidth:360}}>{drawnEdges.map((e,i) => {const a=positions.get(e.source), b=positions.get(e.target);return a&&b?<line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#789ba6" strokeWidth="2"/>:null})}{graphIds.map(id => {const pos=positions.get(id)!;return <g key={id} role="button" tabIndex={0} aria-label={name(id)} onClick={() => setSelected(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected(id)}}}><title>{name(id)}</title><circle cx={pos.x} cy={pos.y} r="23" fill={selected===id?'#0e8275':'#193e50'} stroke="#90e1d4" strokeWidth="2"/><text x={pos.x} y={pos.y+4} textAnchor="middle" fill="white" fontSize="10">{graphIds.indexOf(id)+1}</text><text x={pos.x} y={pos.y+39} textAnchor="middle" fill="currentColor" fontSize="10">{(byId.get(id)?.symbol||byId.get(id)?.path||id).slice(0,22)}</text></g>})}</svg></div>}
      {selected && <p>Selected: {name(selected)} · line {byId.get(selected)?.line ?? 'unknown'}</p>}
      <div className="sw-graph-edges">{visible.map((e) => <div className="sw-graph-edge" key={`${e.source}:${e.target}:${e.kind}`}><button type="button" onClick={() => setSelected(e.source)}>{name(e.source)}</button><span aria-label={e.kind}>{e.kind} →</span><button type="button" onClick={() => setSelected(e.target)}>{name(e.target)}</button></div>)}</div>
    </>}
  </section>
}
