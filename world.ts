import * as T from "three";
import { landscape, elevation, fbm, type Peak } from "./terrain.ts";

function clouds() {
	const size = 512,
		data = new Uint8Array(size * size);
	for (let i = 0; i < data.length; i++) {
		const u = (i % size) / size,
			v = Math.floor(i / size) / size;
		const sample = (x: number, y: number) => fbm(x * 6, y * 6, 7);
		const mix = T.MathUtils.lerp;
		data[i] = T.MathUtils.clamp(
			128 +
				65 *
					mix(
						mix(sample(u, v), sample(u - 1, v), u),
						mix(sample(u, v - 1), sample(u - 1, v - 1), u),
						v,
					),
			0,
			255,
		);
	}
	const t = new T.DataTexture(data, size, size, T.RedFormat);
	t.wrapS = t.wrapT = T.RepeatWrapping;
	t.magFilter = T.LinearFilter;
	t.minFilter = T.LinearMipMapLinearFilter;
	t.generateMipmaps = true;
	t.needsUpdate = true;
	return t;
}
const texture = clouds();
const common = `
uniform vec3 sky,haze,sun,sunDir;
uniform sampler2D clouds;
uniform float time;
varying vec3 world;
varying vec3 tint;
float cloud(vec2 p){return texture2D(clouds,p).r;}
`;
function material(p: Peak, code: string, ground = false) {
	const color = (hex: string) => ({
		value: new T.Color(`#${hex}`).convertLinearToSRGB(),
	});
	return new T.ShaderMaterial({
		uniforms: {
			sky: color(p.sky),
			sunDir: {
				value: new T.Vector3(0.36, -0.078, -1)
					.normalize()
					.applyAxisAngle(new T.Vector3(0, 1, 0), p.yaw),
			},
			haze: color(p.fog),
			sun: color(p.sun),
			clouds: { value: texture },
			time: { value: 0 },
		},
		side: T.DoubleSide,
		vertexColors: ground,
		vertexShader: `varying vec3 world,tint;
 void main(){world=position;
 #ifdef USE_COLOR
 tint=color;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
		fragmentShader:
			common +
			`void main(){
 vec3 d=normalize(world-cameraPosition);
 float glow=length(d-sunDir);
 vec3 col; float opacity=1.;
 ${code}
 gl_FragColor=vec4(col,opacity);
 }`,
	});
}
export function world(p: Peak, detail: number, data: Uint16Array) {
	const scene = new T.Scene();
	const sky = material(
		p,
		`
 float h=d.y;
 col=mix(haze,sky,smoothstep(-.19,.24,h));
 vec2 uv=vec2(atan(d.z,d.x)*.48,h*2.5);
 float veil=cloud(uv+time*.001)+.27*cloud(uv*3.);
 col=mix(col,mix(haze,vec3(1.),.3),smoothstep(.61,.98,veil)*.52);
 col+=vec3(1.,.73,.32)*(.44*exp(-glow*6.)+.7*exp(-glow*31.));
 col=mix(col,vec3(1.,1.,.91),1.-smoothstep(.026,.028,glow));
 for(int i=0;i<5;i++){
 float k=float(i);
 float level=-.15-k*.041+.105*(cloud(vec2(uv.x*1.9,k*.22))-.5)+.035*cloud(vec2(uv.x*9.,k*.21));
 float fog=smoothstep(0.,.09,level-h);
 vec3 distant=mix(sky*.52,haze,clamp(.8-.135*k+fog*.44,0.,1.));
 col=mix(col,distant,1.-smoothstep(level-.002,level,h));
 }
 `,
	);
	scene.add(new T.Mesh(new T.SphereGeometry(110, 48, 24), sky));
	const earth = material(
		p,
		`
 vec2 uv=world.xz+world.y*.45;
 float grain=cloud(uv*.6)+cloud(uv*2.)*.45;
 float striation=cloud(vec2(uv.x*1.25,uv.y*.55)+.15*grain);
 col=tint*(.52+.46*grain+.26*striation);
 float dist=length(world-cameraPosition);
 float mist=cloud(world.xz*.046+vec2(time*.003,0.))+.28*cloud(world.xz*.21-time*.002);
 float bank=smoothstep(.43,1.,mist)*(1.-smoothstep(-2.5,.1,world.y));
 float fog=clamp(.014*max(0.,dist-9.)+.68*bank+.5*smoothstep(21.,38.,dist),0.,.94);
 col=mix(col,mix(sky,haze,.65),fog);
 col+=sun*.28*exp(-glow*5.);
 opacity=1.-smoothstep(18.,24.,max(abs(world.x),abs(world.z)));
 `,
		true,
	);
	earth.transparent = true;
	scene.add(new T.Mesh(landscape(p, detail, data), earth));
	const steam = new T.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: { clouds: { value: texture }, time: { value: 0 } },
		vertexShader: `varying vec2 st;
 void main(){st=uv;
 vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
 origin.xy+=position.xy;
 gl_Position=projectionMatrix*origin;}`,
		fragmentShader: `uniform float time;
 uniform sampler2D clouds;
 varying vec2 st;
 void main(){
 vec2 p=vec2(st.x,st.y-time*.032);
 float n=texture2D(clouds,p*.64).r+.38*texture2D(clouds,p*1.7).r;
 float h=st.y;
 float x=st.x-.5+.19*h*h+.12*h*(n-.55);
 float width=.03+.28*h;
 float opacity=(1.-smoothstep(.0,width,abs(x)))*(1.-smoothstep(.14,.96,h));
 gl_FragColor=vec4(mix(vec3(.55,.52,.52),vec3(1.,.95,.87),n),opacity*smoothstep(.23,.95,n)*.85);
 }`,
	});
	if (p.plume) {
		const plume = new T.Mesh(
			new T.PlaneGeometry(p.plume * 1.55, p.plume),
			steam,
		);
		plume.position.y =
			((elevation(data, 0, 0) - p.datum) * 48 * p.relief) / p.span +
			p.plume / 2 -
			0.08;
		plume.renderOrder = 1;
		scene.add(plume);
	} else steam.dispose();
	return {
		scene,
		tick(t: number) {
			steam.uniforms.time.value =
				earth.uniforms.time.value =
				sky.uniforms.time.value =
					t;
		},
		dispose() {
			for (const obj of scene.children)
				if (obj instanceof T.Mesh) {
					obj.geometry.dispose();
					obj.material.dispose();
				}
		},
	};
}
