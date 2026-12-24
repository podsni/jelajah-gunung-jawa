import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { peaks, elevation, decodeMap } from "./terrain.ts";
import { world } from "./world.ts";
import * as T from "three";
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
