import {
  FULL,
  LAYERS,
  NODES,
  REGION,
  REPLICA,
  TILE,
  type Box,
  type Layer,
  type NodeId,
  type PathId,
  type SysStep,
} from '../../data/system'
import type { Ref } from 'react'
import { hopPts, LANE_Y, LINKS, linkPts, RETURN_CHANNEL, SPARE_LINKS, toD } from './geometry'
import { Envelope, NodeIcon } from './Icons'

const LAYER_ORDER: Layer[] = ['client', 'edge', 'front', 'routing', 'gpu', 'services']

export function SystemMap({
  path,
  steps,
  index,
  box = FULL,
  svgRef,
  className = '',
}: {
  path: PathId
  steps: SysStep[]
  index: number
  /** The part of the map to show; animate it for a camera effect. */
  box?: Box
  svgRef?: Ref<SVGSVGElement>
  className?: string
}) {
  const step = index >= 0 ? steps[index] : undefined
  const visited = new Set(steps.slice(0, index + 1).map((s) => s.at))
  // Our sequence is in the batch from the first decode step until generation ends.
  // The KV cache handoff arrives at the decode GPUs but comes before the sequence joins the batch.
  const firstDecode = steps.findIndex((s) => s.at === 'decode' && s.anim !== 'kvtransfer')
  const lastDecode = steps.findLastIndex((s) => s.at === 'decode')
  const decoding = index >= firstDecode && index <= lastDecode
  const hop = step ? hopPts(step) : undefined
  const packetPath = hop && toD(hop)
  const off = (only?: PathId) => only !== undefined && only !== path

  return (
    <svg
      ref={svgRef}
      className={`sys-map ${className}`}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      role="img"
      aria-label="Map of the LLM service"
    >
      {/* Zones */}
      <text x={80} y={-2} className="sys-zone" textAnchor="middle">
        {LAYERS.client.label}
      </text>
      <text x={260} y={-2} className="sys-zone" textAnchor="middle">
        {LAYERS.edge.label}
      </text>
      <rect className="sys-region" x={REGION.x} y={REGION.y} width={REGION.w} height={REGION.h} rx={22} />
      <text x={REGION.x + 4} y={-2} className="sys-zone">
        Region us-east · one of several
      </text>
      <text x={REGION.x + 20} y={538} className="sys-zone">
        {LAYERS.services.label}
      </text>

      {/* The opened-up GPU server */}
      <g className="sys-chassis">
        <rect x={REPLICA.x} y={REPLICA.y} width={REPLICA.w} height={REPLICA.h} rx={16} />
        <text x={REPLICA.x + 16} y={REPLICA.y + 22} className="sys-chassis-label">
          Replica 2 · x-ray
        </text>
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`translate(${REPLICA.x + 128 + i * 18} ${REPLICA.y + 12})`} className="sys-chip">
            <rect width={14} height={12} rx={2} />
            <circle cx={7} cy={6} r={3} />
          </g>
        ))}
        <text x={REPLICA.x + 16} y={368} className="sys-chassis-label">
          Running batch · 48 conversations
        </text>
        {Array.from({ length: 42 }, (_, i) => (
          <rect
            key={i}
            x={REPLICA.x + 18 + (i % 14) * 18.5}
            y={380 + Math.floor(i / 14) * 15}
            width={12}
            height={10}
            rx={2.5}
            className={`sys-seq ${i === 17 && decoding ? 'ours' : ''} ${decoding ? 'live' : ''}`}
            style={{ animationDelay: `${(i % 9) * 110}ms` }}
          />
        ))}
      </g>

      {/* Links */}
      {LINKS.map((l) => (
        <path key={`${l.a}-${l.b}`} d={toD(linkPts(l.a, l.b))} className={`sys-link ${off(l.only) ? 'off' : ''}`} />
      ))}
      {SPARE_LINKS.map((pts, i) => (
        <path key={i} d={toD(pts)} className="sys-link faint" />
      ))}
      <path d={toD(RETURN_CHANNEL)} className={`sys-return ${step?.back ? 'on' : ''}`} />
      <text x={862} y={LANE_Y - 6} className="sys-lane-label">
        return channel
      </text>
      <text x={(NODES.prefill.cx + NODES.decode.cx) / 2} y={NODES.prefill.cy - 6} textAnchor="middle" className="sys-link-label">
        KV transfer
      </text>
      {packetPath && <path key={`t${index}`} d={packetPath} className={`sys-trail ${step?.back ? 'back' : ''}`} />}

      {/* Nodes */}
      {(Object.keys(NODES) as NodeId[]).map((id) => {
        const n = NODES[id]
        const cls = [
          'sys-node',
          `layer-${n.layer}`,
          off(n.only) ? 'off' : '',
          step?.at === id ? 'active' : '',
          visited.has(id) && step?.at !== id ? 'seen' : '',
        ].join(' ')
        return (
          <g key={id} className={cls}>
            <g transform={`translate(${n.cx} ${n.cy})`}>
              <circle r={TILE + 6} className="sys-ring" />
              <rect x={-TILE} y={-TILE} width={TILE * 2} height={TILE * 2} rx={15} className="sys-tile" />
              <g className="sys-icon">
                <NodeIcon kind={n.icon} />
              </g>
            </g>
            <text x={n.cx} y={n.cy + 41} textAnchor="middle" className="sys-label">
              {n.label}
            </text>
            {n.sub && (
              <text x={n.cx} y={n.cy + 55} textAnchor="middle" className="sys-sub">
                {n.sub}
              </text>
            )}
          </g>
        )
      })}

      {/* The request, or the tokens coming back */}
      {packetPath && (
        <g key={`p${index}`}>
          {step?.back ? (
            [0, 0.2, 0.4, 0.6, 0.8].map((delay) => (
              <rect key={delay} x={-5} y={-4} width={10} height={8} rx={2} className="sys-token" opacity={0}>
                <animateMotion dur="1.6s" begin={`${delay}s`} path={packetPath} fill="freeze" />
                <set attributeName="opacity" to="1" begin={`${delay}s`} />
              </rect>
            ))
          ) : (
            <g opacity={0}>
              <Envelope />
              <animateMotion dur="0.9s" path={packetPath} fill="freeze" />
              <set attributeName="opacity" to="1" begin="0s" />
            </g>
          )}
        </g>
      )}

      {/* Legend */}
      <g className="sys-legend" transform="translate(24 520)">
        {LAYER_ORDER.map((l, i) => (
          <g key={l} transform={`translate(0 ${i * 20})`} className={`layer-${l}`}>
            <rect width={10} height={10} rx={3} y={-9} className="sys-swatch" />
            <text x={16}>{LAYERS[l].label}</text>
          </g>
        ))}
      </g>
    </svg>
  )
}
