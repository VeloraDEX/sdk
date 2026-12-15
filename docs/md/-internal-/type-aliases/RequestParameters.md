[**@velora-dex/sdk**](../../README.md)

***

[@velora-dex/sdk](../../globals.md) / [\<internal\>](../README.md) / RequestParameters

# Type Alias: RequestParameters

> **RequestParameters** = `object`

Defined in: [src/types.ts:45](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L45)

## Description

Any params that can be passed to fetcher. Both the axios and fetch fetchers accept `signal` and `timeout`

## Indexable

> \[`K`: `string`\]: `any`

## Properties

### signal?

> `optional` **signal?**: `AbortSignal`

Defined in: [src/types.ts:47](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L47)

***

### timeout?

> `optional` **timeout?**: `number`

Defined in: [src/types.ts:49](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L49)

#### Description

request timeout in ms, `0` for none
