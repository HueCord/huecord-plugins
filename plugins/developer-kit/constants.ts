export const Setting = {
	// MAIN SETTINGS

	HueCordDeveloper: 'HueCordDeveloper',

	// SUBSETTINGS

	DTAutoConnect: 'DTAutoConnect',
	DTConnect: 'DTConnect',
	DTDisconnect: 'DTDisconnect',

	RDTAutoConnect: 'RDTAutoConnect',
	RDTConnect: 'RDTConnect',
	RDTDisconnect: 'RDTDisconnect',

	EvalJS: 'EvalJS',
	AssetBrowser: 'AssetBrowser',
	TestErrorBoundary: 'TestErrorBoundary',
} as const

export const RouteNames = {
	[Setting.HueCordDeveloper]: 'HueCord Developer',
	[Setting.AssetBrowser]: 'Asset Browser',
	[Setting.EvalJS]: 'Evaluate JavaScript',
	[Setting.TestErrorBoundary]: 'Test ErrorBoundary',
} as const
