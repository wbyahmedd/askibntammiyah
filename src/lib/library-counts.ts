/** Printed-page counts are distinct references; navigation visits every text segment. */
export function readingSegmentCount(volumes: { pageCount: number }[]): number {
  return volumes.reduce((total, volume) => total + volume.pageCount, 0);
}
