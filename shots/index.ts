import type React from 'react';
import type {SfxCue} from '../primitives';
import {m001Meta} from './camera/M001-dolly-zoom/meta';
import {M001Shot} from './camera/M001-dolly-zoom/Shot';
import {m002Meta} from './camera/M002-whip-pan-blur/meta';
import {M002Shot} from './camera/M002-whip-pan-blur/Shot';
import {m009Meta} from './camera/M009-speed-ramp-hold/meta';
import {M009Shot} from './camera/M009-speed-ramp-hold/Shot';
import {m011Meta} from './typography/M011-baseline-mask-rise/meta';
import {M011Shot} from './typography/M011-baseline-mask-rise/Shot';
import {m013Meta} from './typography/M013-staggered-cascade/meta';
import {M013Shot} from './typography/M013-staggered-cascade/Shot';
import {m047Meta} from './lighting/M047-dynamic-spotlight-reveal/meta';
import {M047Shot} from './lighting/M047-dynamic-spotlight-reveal/Shot';
import {m083Meta} from './product-demo/M083-mac-window-lift/meta';
import {M083Shot} from './product-demo/M083-mac-window-lift/Shot';
import {m101Meta} from './openers/M101-letterspace-materialize/meta';
import {M101Shot} from './openers/M101-letterspace-materialize/Shot';
import {m102Meta} from './openers/M102-magician-card-flourish/meta';
import {M102Shot} from './openers/M102-magician-card-flourish/Shot';
import {m103Meta} from './openers/M103-orbit-ring-title-open/meta';
import {M103Shot} from './openers/M103-orbit-ring-title-open/Shot';
import {m104Meta} from './openers/M104-overhead-camera-moves/meta';
import {M104Shot} from './openers/M104-overhead-camera-moves/Shot';
import {m105Meta} from './openers/M105-stroke-segment-build/meta';
import {M105Shot} from './openers/M105-stroke-segment-build/Shot';
import {m106Meta} from './openers/M106-brand-ink-open/meta';
import {M106Shot} from './openers/M106-brand-ink-open/Shot';
import {m107Meta} from './openers/M107-crane-rise-reveal/meta';
import {M107Shot} from './openers/M107-crane-rise-reveal/Shot';
import {m108Meta} from './openers/M108-dataviz-landscape-open/meta';
import {M108Shot} from './openers/M108-dataviz-landscape-open/Shot';
import {m109Meta} from './openers/M109-fracture/meta';
import {M109Shot} from './openers/M109-fracture/Shot';

export interface ShippedShotEntry {
  meta: {
    id: string;
    slug: string;
    title: string;
    titleEn: string;
    durationSec: number;
    supportsTransparent: boolean;
    defaultProps: Record<string, unknown>;
    sfxCues: SfxCue[];
  };
  Component: React.ComponentType<Record<string, unknown>>;
}

export const SHIPPED_SHOTS: ShippedShotEntry[] = [
  {meta: m047Meta, Component: M047Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m011Meta, Component: M011Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m083Meta, Component: M083Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m001Meta, Component: M001Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m002Meta, Component: M002Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m009Meta, Component: M009Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m013Meta, Component: M013Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m101Meta, Component: M101Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m102Meta, Component: M102Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m103Meta, Component: M103Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m104Meta, Component: M104Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m105Meta, Component: M105Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m106Meta, Component: M106Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m107Meta, Component: M107Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m108Meta, Component: M108Shot as unknown as React.ComponentType<Record<string, unknown>>},
  {meta: m109Meta, Component: M109Shot as unknown as React.ComponentType<Record<string, unknown>>},
];
