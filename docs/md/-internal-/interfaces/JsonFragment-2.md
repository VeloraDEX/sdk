[**@velora-dex/sdk**](../../README.md)

***

[@velora-dex/sdk](../../globals.md) / [\<internal\>](../README.md) / JsonFragment

# Interface: JsonFragment

Defined in: [src/types.ts:224](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L224)

## Properties

### anonymous?

> `readonly` `optional` **anonymous?**: `boolean`

Defined in: [src/types.ts:238](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L238)

If the event is anonymous.

***

### constant?

> `readonly` `optional` **constant?**: `boolean`

Defined in: [src/types.ts:248](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L248)

If the function is constant.

***

### gas?

> `readonly` `optional` **gas?**: `string`

Defined in: [src/types.ts:268](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L268)

The gas limit to use when sending a transaction for this function.

***

### inputs?

> `readonly` `optional` **inputs?**: readonly [`JsonFragmentType`](JsonFragmentType-2.md)[]

Defined in: [src/types.ts:258](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L258)

The input parameters.

***

### name?

> `readonly` `optional` **name?**: `string`

Defined in: [src/types.ts:228](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L228)

The name of the error, event, function, etc.

***

### outputs?

> `readonly` `optional` **outputs?**: readonly [`JsonFragmentType`](JsonFragmentType-2.md)[]

Defined in: [src/types.ts:263](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L263)

The output parameters.

***

### payable?

> `readonly` `optional` **payable?**: `boolean`

Defined in: [src/types.ts:243](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L243)

If the function is payable.

***

### stateMutability?

> `readonly` `optional` **stateMutability?**: `string`

Defined in: [src/types.ts:253](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L253)

The mutability state of the function.

***

### type?

> `readonly` `optional` **type?**: `string`

Defined in: [src/types.ts:233](https://github.com/paraswap/paraswap-sdk/blob/master/src/types.ts#L233)

The type of the fragment (e.g. ``event``, ``"function"``, etc.)
