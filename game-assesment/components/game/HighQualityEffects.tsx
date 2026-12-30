import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { HalfFloatType, Vector2, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";

/** High only. Bright emitters bloom; normal road, sky and body paint stay below threshold. */
export function HighQualityEffects() {
  const {gl,scene,camera,size}=useThree(),state=useRef<{composer:EffectComposer;fxaa:ShaderPass;width:number;height:number}|null>(null);
  useEffect(()=>{
    const target=new WebGLRenderTarget(1,1,{type:HalfFloatType});
    const composer=new EffectComposer(gl,target),render=new RenderPass(scene,camera);
    const bloom=new UnrealBloomPass(new Vector2(1,1),.20,.32,1.3),output=new OutputPass(),fxaa=new ShaderPass(FXAAShader);
    composer.addPass(render);composer.addPass(bloom);composer.addPass(output);composer.addPass(fxaa);
    state.current={composer,fxaa,width:0,height:0};
    gl.domElement.setAttribute("data-postprocessing","subtle-bloom-fxaa");
    return()=>{state.current=null;composer.dispose();render.dispose();bloom.dispose();output.dispose();fxaa.dispose();gl.domElement.removeAttribute("data-postprocessing");};
  },[gl,scene,camera]);
  useFrame((_,dt)=>{
    const s=state.current;if(!s){gl.render(scene,camera);return;}
    const ratio=gl.getPixelRatio(),w=Math.round(size.width*ratio),h=Math.round(size.height*ratio);
    if(w!==s.width||h!==s.height){s.composer.setPixelRatio(1);s.composer.setSize(w,h);s.fxaa.material.uniforms.resolution.value.set(1/w,1/h);s.width=w;s.height=h;}
    s.composer.render(dt);
  },1);
  return null;
}
