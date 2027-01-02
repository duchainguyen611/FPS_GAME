/**
 * Nạp các module style nạp đạn (side-effect: mỗi module gọi registerReloadStyle). fpHandRig.ts import file này.
 * Thêm dòng import cho module mới, ví dụ: import './fpReloadRifle';
 */
export {};
import './fpReloadHeavy';
import './fpReloadPistolSmg';
import './fpReloadRifle';
// Sau cùng: đè kịch bản cũ của P90, R8 và súng đôi
import './fpReloadHeld';
import './fpReloadDual';
