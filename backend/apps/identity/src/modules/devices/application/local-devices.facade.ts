import { Injectable } from '@nestjs/common';
import type { DeviceApproval } from '@contracts/identity';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import type { DeviceProof } from '../domain/device-proof.ts';
import type { DeviceRecognition } from '../domain/device-recognition.ts';
import { DeviceRoute } from '../domain/device-route.ts';
import type { DeviceSnapshot } from '../domain/device-snapshot.ts';
import type { RegisterDeviceInput } from '../domain/register-device-input.ts';
import { DeviceRegistry } from './device-registry.ts';
import { DevicesFacade } from './devices.facade.ts';

/** `DevicesFacade` inside the process. */
@Injectable()
export class LocalDevicesFacade extends DevicesFacade {
  constructor(private readonly registry: DeviceRegistry) {
    super();
  }

  /** {@inheritDoc DevicesFacade.recognize} */
  override recognize(
    ref: UserRef,
    proof: DeviceProof | null,
  ): Promise<DeviceRecognition> {
    return this.registry.recognize(ref, proof);
  }

  /** {@inheritDoc DevicesFacade.issueDeviceId} */
  override async issueDeviceId(
    ref: UserRef,
    deviceId: string,
  ): Promise<string> {
    return new DeviceRoute(ref, deviceId).format();
  }

  /** {@inheritDoc DevicesFacade.register} */
  override register(
    ref: UserRef,
    input: RegisterDeviceInput,
  ): Promise<DeviceSnapshot> {
    return this.registry.register(ref, input);
  }

  /** {@inheritDoc DevicesFacade.verifiers} */
  override verifiers(ref: UserRef): Promise<readonly DeviceSnapshot[]> {
    return this.registry.verifiers(ref);
  }

  /** {@inheritDoc DevicesFacade.retireVerifiers} */
  override retireVerifiers(ref: UserRef): Promise<void> {
    return this.registry.retireVerifiers(ref);
  }

  /** {@inheritDoc DevicesFacade.forget} */
  override forget(ref: UserRef): Promise<void> {
    return this.registry.forget(ref);
  }

  /** {@inheritDoc DevicesFacade.enqueueApproval} */
  override enqueueApproval(
    deviceId: string,
    approval: DeviceApproval,
  ): Promise<void> {
    return this.registry.enqueueApproval(deviceId, approval);
  }
}
