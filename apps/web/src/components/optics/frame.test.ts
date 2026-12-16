import { expect,it } from "vitest";
import { framing } from "./frame";

it.each([[390,844],[768,1024],[1440,900],[320,640],[844,390]])("keeps the whole sample in the %i by %i viewport",(w,h)=>{
  const {cx,cy,width,height,scale}=framing(w,h,1600,1000,1);
  expect(cx-width/2).toBeGreaterThan(0);
  expect(cx+width/2).toBeLessThan(w);
  expect(cy-height/2).toBeGreaterThan(55);
  expect(cy+height/2).toBeLessThan(h-(h>w?84:0));
  expect(width).toBeCloseTo(scale*1600);
  expect(height).toBeCloseTo(scale*1000);
});
