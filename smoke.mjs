import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { peaks, elevation, decodeMap } from "./terrain.ts";
import { world } from "./world.ts";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
for (const peak of peaks)
	test(peak.name, () => {
		const data = decodeMap(
			Uint8Array.from(
				readFileSync(`public/maps/${peak.name.toLowerCase()}.bin`),
			).buffer,
		);
		const center = elevation(data, 0, 0);
		const expected = { Semeru: 3663, Bromo: 2154, Raung: 2860 };
		assert.ok(Math.abs(center - expected[peak.name]) < 10);
		const model = world(peak, 160, data);
		const terrain = model.scene.children.find(
			(mesh) => mesh.geometry.type === "PlaneGeometry",
		);
		assert.ok(terrain);
		for (const attr of ["position", "color", "normal"])
			assert.ok(terrain.geometry.attributes[attr].array.every(Number.isFinite));

		const camera = new T.PerspectiveCamera(42, 1, 0.1, 150);
		const target = new T.Vector3(0, 0, 0);
		camera.position
			.setFromSphericalCoords(peak.distance, peak.angle, peak.yaw)
			.add(target);
		camera.lookAt(target);
		camera.updateMatrixWorld();
		const ray = new T.Raycaster();
		ray.setFromCamera(new T.Vector2(), camera);
		assert.ok(ray.intersectObject(terrain).length);
		model.tick(2);
		assert.equal(terrain.material.uniforms.time.value, 2);
		model.dispose();
	});

test("Semeru stays in frame at max zoom in landscape", () => {
	const peak = peaks.find((p) => p.name === "Semeru");
	const data = decodeMap(
		Uint8Array.from(readFileSync("public/maps/semeru.bin")).buffer,
	);
	let summit = 0;
	for (let i = 1; i < data.length; i++) if (data[i] > data[summit]) summit = i;
	const point = new T.Vector3(
		((summit % 513) / 512 - 0.5) * 48,
		((data[summit] - peak.datum) * 48 * peak.relief) / peak.span,
		(Math.floor(summit / 513) / 512 - 0.5) * 48,
	);
	const camera = new T.PerspectiveCamera(42, 1280 / 841, 0.1, 150);
	camera.position.setFromSphericalCoords(peak.distance, peak.angle, peak.yaw);
	const controls = new OrbitControls(camera);
	controls.minDistance = peak.minDistance;
	for (let step = 0; step < 8; step++) {
		camera.position.multiplyScalar(0.8);
		controls.update();
		camera.updateMatrixWorld();
		const projected = point.clone().project(camera);
		assert.ok(
			Math.abs(projected.y) < 1,
			`Summit clipped at zoom step ${step + 1}`,
		);
	}
	assert.ok(camera.position.length() < peak.distance);
});
