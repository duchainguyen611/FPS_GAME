import { GEAR_SVG } from '../game/weaponIcons';

/** Cắt khung nhìn của hình giáp sát mép vẽ, để áo giáp ở hai trường hợp ra đúng một cỡ khi cùng chiều cao. */
const crop = (svg: string, box: string, cls: string) => svg.replace('viewBox="0 0 60 40"', `class="${cls}" viewBox="${box}"`);
const VEST = crop(GEAR_SVG.vest, '15 3 30 34', 'ic-vest'), BOTH = crop(GEAR_SVG.vestHelmet, '0 3 60 34', 'ic-helmet');

/** Áo giáp; có mũ thì thêm cái mũ bên trái, áo giáp giữ nguyên hình (người dùng 2026-12-30). */
export const armorIcon = (helmet: boolean) => (helmet ? BOTH : VEST);
