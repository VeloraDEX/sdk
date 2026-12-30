import { assert } from 'ts-essentials';
import { BASE_BUILDER_CODE_SUFFIX } from '../../helpers/buildConfig';
import type { ExtractAbiMethodNames } from '../../helpers/misc';
import type {
  ConstructProviderFetchInput,
  RequestParameters,
  TxSendOverrides,
} from '../../types';
import type { OrderData } from './buildOrder';
import { constructGetSpender } from '../swap/spender';
import { sanitizeOrderData } from './helpers/misc';
import { ZERO_ADDRESS } from '../common/orders/buildOrderData';
import {
  encodeDAIlikePermitFunctionInput,
  encodeEIP_2612PermitFunctionInput,
} from '../common/orders/encoding';

export type FillOTCOrderFunctions<T> = {
  fillOTCOrder: FillOTCOrcer<T>;
};

type TakerPermitEncodedInputParams = {
  encodedPermitParams: string;
};

type TakerPermit1Data = {
  signature: string;
  deadline: number | bigint | string;
  amount?: string;
  isDaiPermit?: false;
};

type TakerDaiPermitData = {
  signature: string;
  expiry: number | bigint | string;
  nonce: number | bigint | string;
  isDaiPermit: true;
};

type TakerPermitObject =
  | TakerPermitEncodedInputParams
  | TakerPermit1Data
  | TakerDaiPermitData;

export type FillOTCOrcer<T> = (
  orderFillData: {
    order: OrderData;
    signature: string;
    /** @description Permit1 data or DAI Permit data or Token.parmit() input params encoded; Permit by taker for Taker Asset with AugustusRFQ as spender. Orders open to any taker only accept `encodedPermitParams`, and pay out to the permit's owner */
    takerPermit?: TakerPermitObject;
  },
  overrides?: TxSendOverrides,
  requestParams?: RequestParameters
) => Promise<T>;

// much smaller than the whole AugustusRFQ_ABI
const MinAugustusRFQAbi = [
  {
    inputs: [
      {
        components: [
          {
            internalType: 'uint256',
            name: 'nonceAndMeta',
            type: 'uint256',
          },
          {
            internalType: 'uint128',
            name: 'expiry',
            type: 'uint128',
          },
          {
            internalType: 'address',
            name: 'makerAsset',
            type: 'address',
          },
          {
            internalType: 'address',
            name: 'takerAsset',
            type: 'address',
          },
          {
            internalType: 'address',
            name: 'maker',
            type: 'address',
          },
          {
            internalType: 'address',
            name: 'taker',
            type: 'address',
          },
          {
            internalType: 'uint256',
            name: 'makerAmount',
            type: 'uint256',
          },
          {
            internalType: 'uint256',
            name: 'takerAmount',
            type: 'uint256',
          },
        ],
        internalType: 'struct AugustusRFQ.Order',
        name: 'order',
        type: 'tuple',
      },
      {
        internalType: 'bytes',
        name: 'signature',
        type: 'bytes',
      },
    ],
    name: 'fillOrder',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      {
        components: [
          {
            internalType: 'uint256',
            name: 'nonceAndMeta',
            type: 'uint256',
          },
          {
            internalType: 'uint128',
            name: 'expiry',
            type: 'uint128',
          },
          {
            internalType: 'address',
            name: 'makerAsset',
            type: 'address',
          },
          {
            internalType: 'address',
            name: 'takerAsset',
            type: 'address',
          },
          {
            internalType: 'address',
            name: 'maker',
            type: 'address',
          },
          {
            internalType: 'address',
            name: 'taker',
            type: 'address',
          },
          {
            internalType: 'uint256',
            name: 'makerAmount',
            type: 'uint256',
          },
          {
            internalType: 'uint256',
            name: 'takerAmount',
            type: 'uint256',
          },
        ],
        internalType: 'struct AugustusRFQ.Order',
        name: 'order',
        type: 'tuple',
      },
      {
        internalType: 'bytes',
        name: 'signature',
        type: 'bytes',
      },
      {
        internalType: 'uint256',
        name: 'takerTokenFillAmount',
        type: 'uint256',
      },
      {
        internalType: 'address',
        name: 'target',
        type: 'address',
      },
      {
        internalType: 'bytes',
        name: 'permitTakerAsset',
        type: 'bytes',
      },
      {
        internalType: 'bytes',
        name: 'permitMakerAsset',
        type: 'bytes',
      },
    ],
    name: 'partialFillOrderWithTargetPermit',
    outputs: [
      {
        internalType: 'uint256',
        name: 'makerTokenFilledAmount',
        type: 'uint256',
      },
    ],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

type FillOrderMethods = ExtractAbiMethodNames<typeof MinAugustusRFQAbi>;

// 7 words for EIP-2612 permit() params, 8 for DAI-like, the only lengths AugustusRFQ executes
const ENCODED_PERMIT_REGEX = /^0x(?:[\da-f]{64}){7,8}$/i;

// order.taker is zero in public Orders, so the receiver has to come from the permit
function getPublicOrderTarget(takerPermit: TakerPermitObject): string {
  assert(
    'encodedPermitParams' in takerPermit,
    'Orders without a specified taker can only be filled with `takerPermit.encodedPermitParams`'
  );

  const { encodedPermitParams } = takerPermit;
  assert(
    ENCODED_PERMIT_REGEX.test(encodedPermitParams),
    '`encodedPermitParams` must be encoded EIP-2612 or DAI-like permit() params'
  );

  // owner (or holder) is the first word, address is its last 20 bytes
  // lowercased because providers reject mixed-case addresses with a wrong checksum
  const owner = `0x${encodedPermitParams.slice(26, 66).toLowerCase()}`;
  assert(owner !== ZERO_ADDRESS, 'Permit owner must not be the zero address');

  return owner;
}

// returns whatever `contractCaller` returns
// to allow for better versatility
export function constructFillOTCOrder<T>(
  options: ConstructProviderFetchInput<T, 'transactCall'>
): FillOTCOrderFunctions<T> {
  // getAugustusRFQ is cached internally for the same instance of SDK
  // so should persist across same apiUrl & network
  const { getAugustusRFQ } = constructGetSpender(options);
  const dataSuffix =
    options.chainId === 8453 && BASE_BUILDER_CODE_SUFFIX
      ? BASE_BUILDER_CODE_SUFFIX
      : undefined;

  const fillOTCOrder: FillOTCOrcer<T> = async (
    { order, signature, takerPermit },
    overrides = {},
    requestParams
  ) => {
    const isPublicOrder = order.taker === ZERO_ADDRESS;
    const isEmptyPermit =
      !!takerPermit &&
      'encodedPermitParams' in takerPermit &&
      takerPermit.encodedPermitParams === '0x';

    // fillOrder pays out to msg.sender, no target needed
    const isPlainFill = !takerPermit || (isPublicOrder && isEmptyPermit);

    // throws before any request if there's no safe receiver
    const target =
      isPublicOrder && !isPlainFill
        ? getPublicOrderTarget(takerPermit)
        : order.taker;

    const AugustusRFQ = await getAugustusRFQ(requestParams);

    const sanitizedOrder = sanitizeOrderData(order);

    if (isPlainFill) {
      const res = await options.contractCaller.transactCall<FillOrderMethods>({
        address: AugustusRFQ,
        abi: MinAugustusRFQAbi,
        contractMethod: 'fillOrder',
        args: [sanitizedOrder, signature],
        overrides,
        dataSuffix,
      });

      return res;
    }

    let permitTakerAsset: string;
    if ('encodedPermitParams' in takerPermit) {
      permitTakerAsset = takerPermit.encodedPermitParams;
    } else if ('isDaiPermit' in takerPermit && takerPermit.isDaiPermit) {
      // encoded DAI.permit() function params by taker with AugustusRFQ as spender
      permitTakerAsset = encodeDAIlikePermitFunctionInput({
        holder: order.taker,
        spender: AugustusRFQ,
        expiry: takerPermit.expiry,
        nonce: takerPermit.nonce,
        permitSignature: takerPermit.signature,
      });
    } else {
      // encoded TakerAsset.permit() function params by taker with AugustusRFQ as spender, Permit1 only
      permitTakerAsset = encodeEIP_2612PermitFunctionInput({
        owner: order.taker,
        spender: AugustusRFQ,
        value: takerPermit.amount || order.takerAmount, // can use permit with a bigger value, fallback to exact Order takerAmount
        deadline: takerPermit.deadline,
        permitSignature: takerPermit.signature,
      });
    }

    const res = await options.contractCaller.transactCall<FillOrderMethods>({
      address: AugustusRFQ,
      abi: MinAugustusRFQAbi,
      contractMethod: 'partialFillOrderWithTargetPermit',
      args: [
        sanitizedOrder, // order
        signature, // order.signature
        order.takerAmount, // takerTokenFillAmount, can even partially fill
        target,
        permitTakerAsset,
        '0x', // permitMakerAsset, unused because hard to account for changing nonce for long running Orders
      ],
      overrides,
      dataSuffix,
    });

    return res;
  };

  return { fillOTCOrder };
}
