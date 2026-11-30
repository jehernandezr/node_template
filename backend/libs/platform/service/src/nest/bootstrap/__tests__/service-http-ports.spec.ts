import { ServiceHttpPorts } from '../service-http-ports.js';

describe('ServiceHttpPorts', () => {
  it('listens on port 3000 without a Lattice port by default', () => {
    expect(ServiceHttpPorts.of({})).toEqual({ port: 3000 });
  });

  it('reads PORT and LATTICE_PORT', () => {
    expect(ServiceHttpPorts.of({ PORT: '8080', LATTICE_PORT: '8081' })).toEqual(
      {
        port: 8080,
        latticePort: 8081,
      },
    );
  });

  it('has no Lattice port when LATTICE_PORT is empty', () => {
    expect(ServiceHttpPorts.of({ LATTICE_PORT: '' })).toEqual({ port: 3000 });
  });
});
