window.SIA_VISUALS = {
  pendulum(spec, group, { THREE, mesh, rod, vm, V3 }) {
    const arm = new THREE.Group(); arm.position.y = 1; group.add(arm);
    rod(V3(), V3(0, -2, 0), 0.03, vm('#aeb8bd'), arm);
    const bob = mesh(new THREE.SphereGeometry(0.25, 32, 24), vm('#c8312f'), [0, -2, 0], arm);
    const vars = { L: 2 };
    return {
      items: [{ id: 'bob', label: 'Mass', detail: 'Its weight pulls it back to the middle.', pos: V3(0, -1, 0) }],
      box: [3, 3], vars,
      set: v => Object.assign(vars, v),                                  // sliders
      update: t => { arm.rotation.z = 0.6 * Math.cos(t * Math.sqrt(9.8 / vars.L)); },  // every frame
    };
  },
};
