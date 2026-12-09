/** Device-quality detection (pure) and the effect of each tier. */
export type Tier = 'low' | 'medium' | 'high' | 'ultra';

export interface DeviceInfo { cores: number; memoryGB: number | null; mobile: boolean; gpu: string; dpr: number }

/**
 * Heuristic tier: software renderers and phones get low/medium; desktops with ≥8 cores and a real GPU get high.
 * "high" reproduces the pre-v2 rendering exactly, and ultra is only chosen manually.
 */
export function detectTier(d: DeviceInfo): Tier {
  const g = d.gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) return 'low';
  if (d.mobile) return d.cores >= 8 && (d.memoryGB ?? 4) >= 6 ? 'medium' : 'low';
  if (d.cores <= 2 || (d.memoryGB !== null && d.memoryGB < 4)) return 'low';
  if (d.cores < 6 || /intel\(r\) (hd|uhd) graphics [2-5]\d\d\b/.test(g)) return 'medium';
  return 'high';
}

export interface TierEffect { pixelRatioCap: number; pointScale: number; nPart: number; label: string }
export const TIERS: Record<Tier, TierEffect> = {
  low: { pixelRatioCap: 1, pointScale: 1.2, nPart: 40, label: 'Low' },
  medium: { pixelRatioCap: 1.5, pointScale: 1.1, nPart: 50, label: 'Medium' },
  high: { pixelRatioCap: 2, pointScale: 1, nPart: 60, label: 'High' }, // = original defaults
  ultra: { pixelRatioCap: 3, pointScale: 0.9, nPart: 72, label: 'Ultra' },
};

export function gpuName(gl: WebGLRenderingContext | WebGL2RenderingContext | null): string {
  if (!gl) return 'none';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { return 'unknown'; }
}
