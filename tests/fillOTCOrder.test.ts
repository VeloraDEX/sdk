import { encodeAbiParameters, Hex } from 'viem';
import { constructFillOTCOrder } from '../src/methods/otcOrders/fillOrderDirectly';
import {
  encodeDAIlikePermitFunctionInput,
  encodeEIP_2612PermitFunctionInput,
} from '../src/methods/common/orders/encoding';
import { ZERO_ADDRESS } from '../src/methods/common/orders/buildOrderData';
import type { FetcherFunction } from '../src/types';

const AugustusRFQ = '0xe92b586627cca7a83dc919cc7127196d70f55a06';
const maker = '0x1111111111111111111111111111111111111111';
const taker = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd';
const permitSignature = `0x${'11'.repeat(32)}${'22'.repeat(32)}1b`;

const publicOrder = {
  nonceAndMeta: '1',
  expiry: 2000000000,
  makerAsset: '0x2222222222222222222222222222222222222222',
  takerAsset: '0x3333333333333333333333333333333333333333',
  maker,
  taker: ZERO_ADDRESS,
  makerAmount: '100',
  takerAmount: '200',
};
const privateOrder = { ...publicOrder, taker };

const encodePermit = (owner: string) =>
  encodeEIP_2612PermitFunctionInput({
    owner,
    spender: AugustusRFQ,
    value: '200',
    deadline: 2000000000,
    permitSignature,
  });
const encodedPermit = encodePermit(taker);
const encodedDaiPermit = encodeDAIlikePermitFunctionInput({
  holder: taker,
  spender: AugustusRFQ,
  nonce: 0,
  expiry: 2000000000,
  permitSignature,
});
const permit1 = { signature: permitSignature, deadline: 2000000000 };
const daiPermit = {
  signature: permitSignature,
  expiry: 2000000000,
  nonce: 0,
  isDaiPermit: true as const,
};

function createHarness() {
  const transactCall = jest.fn().mockResolvedValue('0xhash');
  const fetcher: FetcherFunction = async <T>() => ({ AugustusRFQ } as T);
  const { fillOTCOrder } = constructFillOTCOrder({
    chainId: 1,
    fetcher,
    contractCaller: { transactCall },
  });
  return { fillOTCOrder, transactCall };
}

describe('fillOTCOrder receiver', () => {
  it.each([
    ['EIP-2612', encodedPermit],
    ['DAI-like', encodedDaiPermit],
    [
      'viem-encoded',
      encodeAbiParameters(
        [
          { type: 'address' },
          { type: 'address' },
          { type: 'uint256' },
          { type: 'uint256' },
          { type: 'uint8' },
          { type: 'bytes32' },
          { type: 'bytes32' },
        ],
        [
          taker,
          AugustusRFQ,
          200n,
          2000000000n,
          27,
          `0x${'11'.repeat(32)}`,
          `0x${'22'.repeat(32)}`,
        ] as [Hex, Hex, bigint, bigint, number, Hex, Hex]
      ),
    ],
  ])(
    'public order with encoded %s permit pays the permit owner',
    async (_, encodedPermitParams) => {
      const { fillOTCOrder, transactCall } = createHarness();
      await fillOTCOrder({
        order: publicOrder,
        signature: '0x1234',
        takerPermit: { encodedPermitParams },
      });

      expect(transactCall).toHaveBeenCalledTimes(1);
      const { contractMethod, args } = transactCall.mock.calls[0][0];
      expect(contractMethod).toBe('partialFillOrderWithTargetPermit');
      // the signed Order must stay unchanged
      expect(args[0]).toEqual(publicOrder);
      expect(args[3]).toBe(taker);
      expect(args[4]).toBe(encodedPermitParams);
    }
  );

  it.each([
    ['empty permit', { encodedPermitParams: '0x' }],
    ['no permit', undefined],
  ])('public order with %s uses fillOrder', async (_, takerPermit) => {
    const { fillOTCOrder, transactCall } = createHarness();
    await fillOTCOrder({
      order: publicOrder,
      signature: '0x1234',
      takerPermit,
    });

    expect(transactCall).toHaveBeenCalledTimes(1);
    expect(transactCall.mock.calls[0][0]).toMatchObject({
      contractMethod: 'fillOrder',
      args: [publicOrder, '0x1234'],
    });
  });

  it.each([
    ['permit signature', permit1, 'encodedPermitParams'],
    ['DAI permit signature', daiPermit, 'encodedPermitParams'],
    ['malformed permit', { encodedPermitParams: '0x5678' }, 'must be encoded'],
    [
      'zero permit owner',
      { encodedPermitParams: encodePermit(ZERO_ADDRESS) },
      'zero address',
    ],
  ])(
    'public order with %s throws before sending',
    async (_, takerPermit, message) => {
      const { fillOTCOrder, transactCall } = createHarness();
      await expect(
        fillOTCOrder({ order: publicOrder, signature: '0x1234', takerPermit })
      ).rejects.toThrow(message);
      expect(transactCall).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['encoded permit', { encodedPermitParams: encodedPermit }, encodedPermit],
    ['empty permit', { encodedPermitParams: '0x' }, '0x'],
    ['permit signature', permit1, encodedPermit],
    ['DAI permit signature', daiPermit, encodedDaiPermit],
  ])(
    'private order with %s pays order.taker',
    async (_, takerPermit, expectedPermit) => {
      const { fillOTCOrder, transactCall } = createHarness();
      await fillOTCOrder({
        order: privateOrder,
        signature: '0x1234',
        takerPermit,
      });

      const { contractMethod, args } = transactCall.mock.calls[0][0];
      expect(contractMethod).toBe('partialFillOrderWithTargetPermit');
      expect(args[3]).toBe(taker);
      expect(args[4]).toBe(expectedPermit);
    }
  );
});
