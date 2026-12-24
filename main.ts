import "@fontsource-variable/manrope";
import "@fontsource/dm-serif-display";
import "./style.css";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
	createElement,
	Info,
	Volume2,
	VolumeX,
	Mountain,
	Sunrise,
	Sunset,
	Sun,
	Plus,
	Minus,
	RotateCcw,
} from "lucide";
import { peaks, decodeMap } from "./terrain.ts";
import { world } from "./world.ts";

function get<E extends HTMLElement = HTMLElement>(selector: string): E {
	const el = document.querySelector<E>(selector);
	if (!el) throw new Error(`Missing ${selector}`);
	return el;
}
const canvas = get<HTMLCanvasElement>("canvas");
function button(id: string, icon: typeof Info, click: () => void) {
	const b = get(`#${id}`);
	b.setAttribute("aria-label", b.title);
	b.replaceChildren(createElement(icon));
	b.onclick = click;
}
button("info", Info, () => document.querySelector("dialog")?.showModal());
let audio: AudioContext | undefined;
button("sound", VolumeX, async () => {
	if (!audio) {
		audio = new AudioContext();
		const buffer = audio.createBuffer(
			1,
			audio.sampleRate * 8,
			audio.sampleRate,
		);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() - 0.5;
		const wind = audio.createBufferSource(),
			filter = audio.createBiquadFilter();
		wind.buffer = buffer;
		wind.loop = true;
		filter.frequency.value = 340;
		const wave = audio.createOscillator(),
			amp = audio.createGain();
		wave.frequency.value = 0.12;
		amp.gain.value = 115;
		wave.connect(amp).connect(filter.frequency);
		wave.start();
		wind.connect(filter).connect(audio.destination);
		wind.start();
		await audio.resume();
	} else if (audio.state === "running") await audio.suspend();
	else await audio.resume();
	const on = audio.state === "running";
	get("#sound").replaceChildren(createElement(on ? Volume2 : VolumeX));
	get("#sound").setAttribute("aria-pressed", String(on));
});
get("#retry").onclick = () => location.reload();
function fail() {
	get("#error").hidden = false;
}
canvas.addEventListener("webglcontextlost", fail);
async function start() {
	const maps = await Promise.all(
		peaks.map(async (p) => {
			const res = await fetch(`/maps/${p.name.toLowerCase()}.bin`);
			if (!res.ok) throw new Error(res.statusText);
			return decodeMap(await res.arrayBuffer());
		}),
	);

	const renderer = new T.WebGLRenderer({ canvas, antialias: true });
	canvas.addEventListener("webglcontextrestored", () => {
		get("#error").hidden = true;
	});
	const camera = new T.PerspectiveCamera(42, 1, 0.1, 150);
	const controls = new OrbitControls(camera, canvas);
	controls.enablePan = false;
	controls.enableDamping = true;
	controls.minPolarAngle = 0.23;
	controls.maxDistance = 19;
	let active = 0;
	let current: ReturnType<typeof world>;
	function reset() {
		controls.enableDamping = false;
		controls.update();
		controls.enableDamping = true;
		const p = peaks[active];
		controls.minDistance = p.minDistance;
		controls.maxPolarAngle = p.name === "Bromo" ? 1.1 : 1.35;
		controls.target.set(0, 0, 0);
		camera.position
			.set(0, controls.target.y, 0)
			.add(new T.Vector3().setFromSphericalCoords(p.distance, p.angle, p.yaw));
		camera.zoom = 1;
		controls.update();
	}
	function zoom(factor: number) {
		camera.position
			.sub(controls.target)
			.multiplyScalar(factor)
			.add(controls.target);
		controls.update();
	}
	button("plus", Plus, () => zoom(0.8));
	button("minus", Minus, () => zoom(1.25));
	button("reset", RotateCcw, reset);
	renderer.setSize(184, 108, false);
	const options = peaks.map((peak, i) => {
		active = i;
		reset();
		camera.aspect = 184 / 108;
		camera.updateProjectionMatrix();
		const preview = world(peak, 128, maps[i]);
		renderer.render(preview.scene, camera);
		const option = document.createElement("button");
		const thumb = new Image();
		thumb.alt = "";
		thumb.src = canvas.toDataURL();
		option.append(thumb, peak.name);
		option.onclick = () => select(i);
		get("nav").append(option);
		preview.dispose();
		return option;
	});
	function select(index: number) {
		active = index;
		const peak = peaks[index];
		current?.dispose();
		current = world(peak, innerWidth < 700 ? 320 : 512, maps[index]);
		options.forEach((b, i) => {
			b.setAttribute("aria-pressed", String(i === index));
		});
		get("h1").textContent = peak.name;
		get("#height").replaceChildren(
			createElement(Mountain),
			`${peak.altitude} mdpl`,
		);
		get("#time").replaceChildren(
			createElement([Sunrise, Sunset, Sun][index]),
			peak.time,
		);
		reset();
	}
	function resize() {
		camera.aspect = innerWidth / innerHeight;
		camera.fov = camera.aspect < 1 ? 54 : 42;
		camera.updateProjectionMatrix();
		renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
		renderer.setSize(innerWidth, innerHeight, false);
	}
	window.addEventListener("resize", resize);
	resize();
	select(0);
	get("#loading").remove();
	let last = -Infinity;
	let dirty = true;
	controls.addEventListener("change", () => {
		dirty = true;
	});
	window.addEventListener("resize", () => {
		dirty = true;
	});
	renderer.setAnimationLoop((ms) => {
		controls.update();
		if (!dirty && ms - last < 66) return;
		dirty = false;
		last = ms;
		current.tick(ms / 1000);
		renderer.render(current.scene, camera);
	});
}
start().catch((error) => {
	console.error(error);
	get("#loading")?.remove();
	fail();
});
