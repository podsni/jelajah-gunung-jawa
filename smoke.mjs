import test from "node:test";
import assert from "node:assert/strict";
import { peaks, elevation } from "./terrain.ts";
import { world } from "./world.ts";
import * as T from "three";
for (const peak of peaks)
	test(peak.name, () => {
		const model = world(peak, 160);
		const terrain = model.scene.children.find(
			(mesh) => mesh.geometry.type === "PlaneGeometry",
		);
		assert.ok(terrain);
		for (const attr of ["position", "color", "normal"])
			assert.ok(terrain.geometry.attributes[attr].array.every(Number.isFinite));
		assert.ok(elevation(peak, 0, peak.rim) > elevation(peak, 0, 0));
		const camera = new T.PerspectiveCamera(42, 1, 0.1, 150);
		const target = new T.Vector3(0, peak.height * 0.55, 0);
		camera.position.setFromSphericalCoords(17, peak.angle, 0).add(target);
		camera.lookAt(target);
		camera.updateMatrixWorld();
		const ray = new T.Raycaster();
		ray.setFromCamera(new T.Vector2(), camera);
		assert.ok(ray.intersectObject(terrain).length);
		model.tick(2);
		assert.equal(terrain.material.uniforms.time.value, 2);
		model.dispose();
	});
