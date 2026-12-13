import type { IconKind } from '../../data/system'

/** Line icons drawn in a 32 × 32 box centred on 0,0. Stroke colour comes from CSS. */
export function NodeIcon({ kind }: { kind: IconKind }) {
  switch (kind) {
    case 'browser':
      return (
        <g>
          <rect x={-14} y={-11} width={28} height={22} rx={3} />
          <path d="M -14 -5 H 14" />
          <circle cx={-10} cy={-8} r={0.9} className="fill" />
          <circle cx={-7} cy={-8} r={0.9} className="fill" />
          <circle cx={-4} cy={-8} r={0.9} className="fill" />
          <path d="M -8 0 h 10 a 2 2 0 0 1 2 2 v 3 a 2 2 0 0 1 -2 2 h -6 l -3 2.5 v -2.5 h -1 a 2 2 0 0 1 -2 -2 v -3 a 2 2 0 0 1 2 -2 z" />
        </g>
      )
    case 'code':
      return (
        <g>
          <rect x={-14} y={-11} width={28} height={22} rx={3} />
          <path d="M -5 -4 L -10 0 L -5 4 M 5 -4 L 10 0 L 5 4 M 2 -6 L -2 6" />
        </g>
      )
    case 'globe':
      return (
        <g>
          <circle r={12} />
          <ellipse rx={5.5} ry={12} />
          <path d="M -12 0 H 12 M -10 -6 H 10 M -10 6 H 10" />
        </g>
      )
    case 'cloud':
      return (
        <g>
          <path d="M -9 5 a 6 6 0 0 1 -0.5 -12 a 8 8 0 0 1 15 -1.5 a 5.5 5.5 0 0 1 3 13.5 z" />
          <path d="M -6 9 v 4 M 0 9 v 4 M 6 9 v 4" />
          <circle cx={-6} cy={14} r={1.3} className="fill" />
          <circle cx={0} cy={14} r={1.3} className="fill" />
          <circle cx={6} cy={14} r={1.3} className="fill" />
        </g>
      )
    case 'balancer':
      return (
        <g>
          <circle cx={-10} cy={0} r={3.2} className="fill" />
          <path d="M -7 0 C 0 0 1 -9 8 -9 M -7 0 H 8 M -7 0 C 0 0 1 9 8 9" />
          <circle cx={11} cy={-9} r={2.6} />
          <circle cx={11} cy={0} r={2.6} />
          <circle cx={11} cy={9} r={2.6} />
        </g>
      )
    case 'server':
      return (
        <g>
          <rect x={-13} y={-12} width={26} height={10} rx={2} />
          <rect x={-13} y={2} width={26} height={10} rx={2} />
          <circle cx={-8} cy={-7} r={1.2} className="fill" />
          <circle cx={-8} cy={7} r={1.2} className="fill" />
          <path d="M 0 -7 H 9 M 0 7 H 9" />
        </g>
      )
    case 'lock':
      return (
        <g>
          <rect x={-10} y={-2} width={20} height={14} rx={2.5} />
          <path d="M -6 -2 V -6 a 6 6 0 0 1 12 0 V -2" />
          <circle cx={0} cy={4} r={1.8} className="fill" />
          <path d="M 0 5 V 8" />
        </g>
      )
    case 'shield':
      return (
        <g>
          <path d="M 0 -13 L 11 -8.5 V -1 C 11 6.5 5.5 11 0 13 C -5.5 11 -11 6.5 -11 -1 V -8.5 Z" />
          <path d="M -5 0 L -1 4 L 6 -4" />
        </g>
      )
    case 'router':
      return (
        <g>
          <path d="M -13 0 H -3 C 2 0 3 -9 9 -9 M -3 0 H 9 M -3 0 C 2 0 3 9 9 9" />
          <path d="M 6 -12 L 10 -9 L 6 -6 M 6 -3 L 10 0 L 6 3 M 6 6 L 10 9 L 6 12" />
          <circle cx={-13} cy={0} r={2} className="fill" />
        </g>
      )
    case 'queue':
      return (
        <g>
          <rect x={-13} y={-11} width={18} height={5} rx={2.5} />
          <rect x={-13} y={-2.5} width={18} height={5} rx={2.5} />
          <rect x={-13} y={6} width={18} height={5} rx={2.5} className="fill" />
          <path d="M 9 -8 V 9 M 6 6 L 9 9.5 L 12 6" />
        </g>
      )
    case 'tokens':
      return (
        <g>
          <path d="M -13 -9 H 13" strokeDasharray="3 2" />
          <rect x={-14} y={-3} width={8} height={9} rx={2} />
          <rect x={-4} y={-3} width={8} height={9} rx={2} className="fill" />
          <rect x={6} y={-3} width={8} height={9} rx={2} />
          <path d="M -10 10 v 3 M 0 10 v 3 M 10 10 v 3" />
        </g>
      )
    case 'memory':
      return (
        <g>
          <rect x={-14} y={-8} width={28} height={13} rx={2} />
          <rect x={-10} y={-5} width={5} height={7} rx={1} className="fill" />
          <rect x={-2.5} y={-5} width={5} height={7} rx={1} className="fill" />
          <rect x={5} y={-5} width={5} height={7} rx={1} className="fill" />
          <path d="M -11 5 v 4 M -7 5 v 4 M -3 5 v 4 M 1 5 v 4 M 5 5 v 4 M 9 5 v 4" />
        </g>
      )
    case 'parallel':
      return (
        <g>
          <path d="M -13 -9 H 8 M -13 -3 H 8 M -13 3 H 8 M -13 9 H 8" />
          <path d="M 5 -12 L 9 -9 L 5 -6 M 5 -6 L 9 -3 L 5 0 M 5 0 L 9 3 L 5 6 M 5 6 L 9 9 L 5 12" />
        </g>
      )
    case 'loop':
      return (
        <g>
          <path d="M 10 -5 A 11 11 0 1 0 11 3" />
          <path d="M 6 -7 L 10.5 -4.5 L 12 -9.5" />
          <rect x={-3.5} y={-3.5} width={7} height={7} rx={1.5} className="fill" />
        </g>
      )
    case 'gpu':
      return (
        <g>
          <rect x={-15} y={-9} width={30} height={16} rx={2.5} />
          <circle cx={-6} cy={-1} r={4.5} />
          <circle cx={7} cy={-1} r={4.5} />
          <path d="M -6 -5.5 V 3.5 M -10.5 -1 H -1.5 M 7 -5.5 V 3.5 M 2.5 -1 H 11.5" opacity={0.6} />
          <path d="M -11 7 v 4 M -7 7 v 4 M -3 7 v 4 M 1 7 v 4 M 5 7 v 4" />
        </g>
      )
    case 'database':
      return (
        <g>
          <ellipse cy={-9} rx={11} ry={4} />
          <path d="M -11 -9 V 9 a 11 4 0 0 0 22 0 V -9" />
          <path d="M -11 0 a 11 4 0 0 0 22 0" />
        </g>
      )
    case 'gauge':
      return (
        <g>
          <path d="M -12 6 A 12 12 0 0 1 12 6" />
          <path d="M -9 -1 l 2 1.5 M 0 -6 v 2.5 M 9 -1 l -2 1.5" />
          <path d="M 0 6 L 6 -3" />
          <circle cx={0} cy={6} r={2} className="fill" />
          <path d="M -12 11 H 12" />
        </g>
      )
    case 'logs':
      return (
        <g>
          <path d="M -11 -13 H 4 L 9 -8 V 4 M -11 -13 V 12 H 0" />
          <path d="M -7 -7 H 3 M -7 -2 H 5 M -7 3 H 0" />
          <circle cx={6} cy={8} r={4} />
          <path d="M 9 11 L 13 15" />
        </g>
      )
    case 'scale':
      return (
        <g>
          <rect x={-14} y={-12} width={16} height={6} rx={1.5} />
          <rect x={-14} y={-3} width={16} height={6} rx={1.5} />
          <rect x={-14} y={6} width={16} height={6} rx={1.5} strokeDasharray="2 2" />
          <path d="M 9 -12 V 12 M 5.5 -8.5 L 9 -12 L 12.5 -8.5 M 5.5 8.5 L 9 12 L 12.5 8.5" />
        </g>
      )
  }
}

/** The request travelling between components: a small envelope. */
export function Envelope() {
  return (
    <g className="sys-envelope">
      <rect x={-8} y={-5.5} width={16} height={11} rx={2} />
      <path d="M -8 -4.5 L 0 1.5 L 8 -4.5" />
    </g>
  )
}
