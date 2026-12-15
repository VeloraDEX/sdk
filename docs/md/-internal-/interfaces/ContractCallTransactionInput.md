[**@velora-dex/sdk**](../../README.md)

***

[@velora-dex/sdk](../../globals.md) / [\<internal\>](../README.md) / ContractCallTransactionInput

# Interface: ContractCallTransactionInput\<T\>

Defined in: [src/types.ts:111](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L111)

## Extends

- [`ContractCallInput`](ContractCallInput.md)\<`T`\>

## Type Parameters

### T

`T` *extends* `string`

## Properties

### abi

> **abi**: readonly [`JsonFragment`](JsonFragment-2.md)[]

Defined in: [src/types.ts:101](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L101)

#### Inherited from

[`ContractCallInput`](ContractCallInput.md).[`abi`](ContractCallInput.md#abi)

***

### address

> **address**: `string`

Defined in: [src/types.ts:100](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L100)

#### Inherited from

[`ContractCallInput`](ContractCallInput.md).[`address`](ContractCallInput.md#address)

***

### args

> **args**: `any`[]

Defined in: [src/types.ts:103](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L103)

#### Inherited from

[`ContractCallInput`](ContractCallInput.md).[`args`](ContractCallInput.md#args)

***

### contractMethod

> **contractMethod**: `T`

Defined in: [src/types.ts:102](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L102)

#### Inherited from

[`ContractCallInput`](ContractCallInput.md).[`contractMethod`](ContractCallInput.md#contractmethod)

***

### dataSuffix?

> `optional` **dataSuffix?**: `` `0x${string}` ``

Defined in: [src/types.ts:115](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L115)

Hex-encoded suffix to append before sending; custom callers must honor it.

***

### overrides

> **overrides**: [`TxSendOverrides`](../../interfaces/TxSendOverrides.md)

Defined in: [src/types.ts:113](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L113)
