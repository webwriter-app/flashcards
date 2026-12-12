// @webwriter/build ships its test helper without declarations.
declare module "@webwriter/build/test" {
	export const getMochaConfig: () => Mocha.MochaOptions;
}
