declare module 'dotted-map' {
  export type DottedMapOptions = {
    height?: number;
    width?: number;
    grid?: 'vertical' | 'diagonal';
  };

  export type DottedMapPoint = {
    x: number;
    y: number;
  };

  export default class DottedMap {
    constructor(options?: DottedMapOptions);
    getPoints(): DottedMapPoint[];
  }
}
