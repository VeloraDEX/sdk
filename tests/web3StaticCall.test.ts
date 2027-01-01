import Web3 from 'web3';
import { constructContractCaller } from '../src/helpers/providers/web3';

const token = '0x0000000000000000000000000000000000000003';
const abi = [
  {
    type: 'function',
    name: 'totalSupply',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
];

function createHarness() {
  const blocks: unknown[] = [];
  const web3 = new Web3({
    request: async ({ method, params }: { method: string; params?: any }) => {
      if (method === 'eth_call') {
        blocks.push(params[1]);
        return `0x${'1'.padStart(64, '0')}`;
      }
      throw new Error(`Unexpected request: ${method}`);
    },
  } as any);

  return { caller: constructContractCaller(web3), blocks };
}

describe('web3 static calls', () => {
  test.each([
    [undefined, 'latest'],
    ['latest', 'latest'],
    ['earliest', 'earliest'],
    [18_000_000, '0x112a880'],
  ])('reads at the requested block %s', async (block, expected) => {
    const { caller, blocks } = createHarness();

    const totalSupply = await caller.staticCall<bigint>({
      address: token,
      abi,
      contractMethod: 'totalSupply',
      args: [],
      overrides: { block },
    });

    expect(totalSupply).toBe(1n);
    expect(blocks).toEqual([expected]);
  });
});
