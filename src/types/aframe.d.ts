/** Aliased to UMD `aframe-master.js` in next.config (sets `globalThis.AFRAME`). */
declare module 'aframe' {
  const AFRAME: unknown;
  export default AFRAME;
  export { AFRAME };
}

declare module 'aframe/dist/aframe-master.js' {
  const AFRAME: unknown;
  export default AFRAME;
  export { AFRAME };
}

declare module '@ar-js-org/ar.js/aframe/build/aframe-ar.js' {
  const ARJS: unknown;
  export default ARJS;
}
