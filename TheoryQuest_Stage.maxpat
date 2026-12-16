{
	"patcher": {
		"fileversion": 1,
		"appversion": {
			"major": 8,
			"minor": 1,
			"revision": 2,
			"architecture": "x64",
			"modernui": 1
		},
		"classnamespace": "box",
		"rect": [
			60,
			60,
			1240,
			760
		],
		"openrect": [
			0,
			0,
			0,
			169
		],
		"bglocked": 0,
		"openinpresentation": 1,
		"default_fontsize": 10,
		"default_fontface": 0,
		"default_fontname": "Arial Bold",
		"gridonopen": 1,
		"gridsize": [
			8,
			8
		],
		"gridsnaponopen": 1,
		"objectsnaponopen": 1,
		"statusbarvisible": 2,
		"toolbarvisible": 1,
		"lefttoolbarpinned": 0,
		"toptoolbarpinned": 0,
		"righttoolbarpinned": 0,
		"bottomtoolbarpinned": 0,
		"toolbars_unpinned_last_save": 0,
		"tallnewobj": 0,
		"boxanimatetime": 500,
		"enablehscroll": 1,
		"enablevscroll": 1,
		"devicewidth": 340,
		"description": "MIDI 鍵盤で楽譜を読んで拍に合わせるゲーム。MIDI は加工せずに後段の音源へ通す。",
		"digest": "",
		"tags": "",
		"style": "",
		"subpatcher_template": "",
		"title": "Theory Quest スコア・ステージ M36",
		"boxes": [
			{
				"box": {
					"id": "ui-bg",
					"maxclass": "panel",
					"patching_rect": [
						700,
						20,
						340,
						169
					],
					"presentation": 1,
					"presentation_rect": [
						0,
						0,
						340,
						169
					],
					"numinlets": 1,
					"numoutlets": 0,
					"bgcolor": [
						0.106,
						0.078,
						0.251,
						1
					],
					"mode": 0,
					"background": 1,
					"border": 0
				}
			},
			{
				"box": {
					"id": "ui-title",
					"maxclass": "comment",
					"text": "Theory Quest  スコア・ステージ",
					"patching_rect": [
						700,
						200,
						300,
						20
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						5,
						324,
						20
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 14,
					"textcolor": [
						1,
						0.882,
						0.302,
						1
					],
					"fontface": 1
				}
			},
			{
				"box": {
					"id": "ui-open",
					"maxclass": "live.text",
					"text": "ステージを開く",
					"texton": "ステージを開く",
					"mode": 0,
					"patching_rect": [
						40,
						470,
						120,
						22
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						30,
						130,
						24
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 0,
					"varname": "ui-open"
				}
			},
			{
				"box": {
					"id": "ui-hint",
					"maxclass": "comment",
					"text": "ゲーム画面は別ウィンドウ",
					"patching_rect": [
						700,
						225,
						200,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						146,
						33,
						190,
						18
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 11,
					"textcolor": [
						0.79,
						0.75,
						0.93,
						1
					]
				}
			},
			{
				"box": {
					"id": "ui-s1",
					"maxclass": "comment",
					"text": "状態：起動中…",
					"patching_rect": [
						700,
						250,
						320,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						60,
						324,
						18
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 11,
					"textcolor": [
						1,
						0.965,
						0.89,
						1
					]
				}
			},
			{
				"box": {
					"id": "ui-s2",
					"maxclass": "comment",
					"text": "Live：-",
					"patching_rect": [
						700,
						270,
						320,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						79,
						324,
						18
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 11,
					"textcolor": [
						1,
						0.965,
						0.89,
						1
					]
				}
			},
			{
				"box": {
					"id": "ui-s3",
					"maxclass": "comment",
					"text": "MIDI：まだ入力なし",
					"patching_rect": [
						700,
						290,
						320,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						98,
						324,
						18
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 11,
					"textcolor": [
						1,
						0.965,
						0.89,
						1
					]
				}
			},
			{
				"box": {
					"id": "ui-calib",
					"maxclass": "live.numbox",
					"patching_rect": [
						300,
						470,
						52,
						15
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						124,
						56,
						17
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						"float"
					],
					"parameter_enable": 1,
					"varname": "ui-calib",
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Judge Offset",
							"parameter_shortname": "Offset",
							"parameter_type": 0,
							"parameter_mmin": -150,
							"parameter_mmax": 150,
							"parameter_initial": [
								0
							],
							"parameter_initial_enable": 1,
							"parameter_unitstyle": 2
						}
					}
				}
			},
			{
				"box": {
					"id": "ui-calib-l",
					"maxclass": "comment",
					"text": "判定補正（＋＝遅く聞こえる環境向け）",
					"patching_rect": [
						360,
						470,
						260,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						68,
						123,
						270,
						18
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 11,
					"textcolor": [
						0.79,
						0.75,
						0.93,
						1
					]
				}
			},
			{
				"box": {
					"id": "ui-thru",
					"maxclass": "comment",
					"text": "MIDI は加工せずに次の音源へ通します",
					"patching_rect": [
						700,
						310,
						300,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						8,
						146,
						324,
						18
					],
					"numinlets": 1,
					"numoutlets": 0,
					"fontname": "Hiragino Sans",
					"fontsize": 11,
					"textcolor": [
						0.18,
						0.9,
						0.84,
						1
					]
				}
			},
			{
				"box": {
					"id": "midi-in",
					"maxclass": "newobj",
					"text": "midiin",
					"patching_rect": [
						40,
						40,
						50,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						"int"
					]
				}
			},
			{
				"box": {
					"id": "midi-out",
					"maxclass": "newobj",
					"text": "midiout",
					"patching_rect": [
						40,
						120,
						55,
						22
					],
					"numinlets": 1,
					"numoutlets": 0,
					"outlettype": []
				}
			},
			{
				"box": {
					"id": "midi-parse",
					"maxclass": "newobj",
					"text": "midiparse",
					"patching_rect": [
						200,
						80,
						90,
						22
					],
					"numinlets": 1,
					"numoutlets": 8,
					"outlettype": [
						"",
						"",
						"",
						"int",
						"int",
						"",
						"int",
						""
					]
				}
			},
			{
				"box": {
					"id": "note-trig",
					"maxclass": "newobj",
					"text": "t l b",
					"patching_rect": [
						200,
						120,
						50,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "note-pre",
					"maxclass": "newobj",
					"text": "prepend note",
					"patching_rect": [
						200,
						330,
						85,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "transport",
					"maxclass": "newobj",
					"text": "transport",
					"patching_rect": [
						330,
						200,
						160,
						22
					],
					"numinlets": 2,
					"numoutlets": 9,
					"outlettype": [
						"int",
						"int",
						"float",
						"float",
						"float",
						"",
						"int",
						"float",
						""
					]
				}
			},
			{
				"box": {
					"id": "tp-res",
					"maxclass": "newobj",
					"text": "prepend res",
					"patching_rect": [
						330,
						250,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "tp-tempo",
					"maxclass": "newobj",
					"text": "prepend tp",
					"patching_rect": [
						410,
						250,
						70,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "tp-state",
					"maxclass": "newobj",
					"text": "prepend st",
					"patching_rect": [
						485,
						250,
						70,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "tp-ticks",
					"maxclass": "newobj",
					"text": "prepend tk",
					"patching_rect": [
						560,
						250,
						70,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "this-device",
					"maxclass": "newobj",
					"text": "live.thisdevice",
					"patching_rect": [
						40,
						200,
						100,
						22
					],
					"numinlets": 1,
					"numoutlets": 3,
					"outlettype": [
						"bang",
						"int",
						"int"
					]
				}
			},
			{
				"box": {
					"id": "boot-trig",
					"maxclass": "newobj",
					"text": "t b b b",
					"patching_rect": [
						40,
						240,
						60,
						22
					],
					"numinlets": 1,
					"numoutlets": 3,
					"outlettype": [
						"bang",
						"bang",
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "msg-init",
					"maxclass": "message",
					"text": "init",
					"patching_rect": [
						40,
						290,
						35,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "msg-one",
					"maxclass": "message",
					"text": "1",
					"patching_rect": [
						110,
						290,
						25,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "open-delay",
					"maxclass": "newobj",
					"text": "delay 600",
					"patching_rect": [
						150,
						290,
						65,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "metro",
					"maxclass": "newobj",
					"text": "metro 15",
					"patching_rect": [
						110,
						330,
						60,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "tick-trig",
					"maxclass": "newobj",
					"text": "t b b",
					"patching_rect": [
						110,
						370,
						40,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"bang",
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "msg-tick",
					"maxclass": "message",
					"text": "tick",
					"patching_rect": [
						110,
						410,
						35,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "core",
					"maxclass": "newobj",
					"text": "js tq_device.js",
					"patching_rect": [
						200,
						420,
						110,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					]
				}
			},
			{
				"box": {
					"id": "calib-pre",
					"maxclass": "newobj",
					"text": "prepend calib",
					"patching_rect": [
						300,
						495,
						85,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "st-route",
					"maxclass": "newobj",
					"text": "route s1 s2 s3",
					"patching_rect": [
						330,
						560,
						110,
						22
					],
					"numinlets": 1,
					"numoutlets": 4,
					"outlettype": [
						"",
						"",
						"",
						""
					]
				}
			},
			{
				"box": {
					"id": "st-set0",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						330,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "st-set1",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						420,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "st-set2",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						510,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "stage",
					"maxclass": "newobj",
					"text": "p stage",
					"patching_rect": [
						200,
						500,
						70,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					],
					"patcher": {
						"fileversion": 1,
						"appversion": {
							"major": 8,
							"minor": 1,
							"revision": 2,
							"architecture": "x64",
							"modernui": 1
						},
						"classnamespace": "box",
						"rect": [
							80,
							80,
							1280,
							720
						],
						"openinpresentation": 1,
						"toolbarvisible": 0,
						"enablehscroll": 0,
						"enablevscroll": 0,
						"default_fontsize": 12,
						"default_fontname": "Arial",
						"boxes": [
							{
								"box": {
									"id": "s-ctl",
									"maxclass": "inlet",
									"patching_rect": [
										20,
										20,
										30,
										30
									],
									"numinlets": 0,
									"numoutlets": 1,
									"outlettype": [
										""
									],
									"comment": "pcontrol"
								}
							},
							{
								"box": {
									"id": "s-in",
									"maxclass": "inlet",
									"patching_rect": [
										80,
										20,
										30,
										30
									],
									"numinlets": 0,
									"numoutlets": 1,
									"outlettype": [
										""
									],
									"comment": "to jweb"
								}
							},
							{
								"box": {
									"id": "s-web",
									"maxclass": "jweb",
									"patching_rect": [
										20,
										70,
										1280,
										720
									],
									"presentation": 1,
									"presentation_rect": [
										0,
										0,
										1280,
										720
									],
									"numinlets": 1,
									"numoutlets": 1,
									"outlettype": [
										""
									],
									"rendermode": 1
								}
							},
							{
								"box": {
									"id": "s-out",
									"maxclass": "outlet",
									"patching_rect": [
										20,
										800,
										30,
										30
									],
									"numinlets": 1,
									"numoutlets": 0,
									"comment": "from jweb"
								}
							}
						],
						"lines": [
							{
								"patchline": {
									"source": [
										"s-in",
										0
									],
									"destination": [
										"s-web",
										0
									]
								}
							},
							{
								"patchline": {
									"source": [
										"s-web",
										0
									],
									"destination": [
										"s-out",
										0
									]
								}
							}
						]
					}
				}
			},
			{
				"box": {
					"id": "pctl",
					"maxclass": "newobj",
					"text": "pcontrol",
					"patching_rect": [
						120,
						500,
						60,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "msg-open",
					"maxclass": "message",
					"text": "open",
					"patching_rect": [
						120,
						470,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "open-trig",
					"maxclass": "newobj",
					"text": "t b",
					"patching_rect": [
						40,
						500,
						30,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "web-route",
					"maxclass": "newobj",
					"text": "route ui",
					"patching_rect": [
						200,
						540,
						60,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					]
				}
			},
			{
				"box": {
					"id": "ui-pre",
					"maxclass": "newobj",
					"text": "prepend ui",
					"patching_rect": [
						200,
						575,
						70,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			}
		],
		"lines": [
			{
				"patchline": {
					"source": [
						"midi-in",
						0
					],
					"destination": [
						"midi-out",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"midi-in",
						0
					],
					"destination": [
						"midi-parse",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"midi-parse",
						0
					],
					"destination": [
						"note-trig",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"note-trig",
						0
					],
					"destination": [
						"note-pre",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"note-trig",
						1
					],
					"destination": [
						"transport",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"transport",
						3
					],
					"destination": [
						"tp-res",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"transport",
						4
					],
					"destination": [
						"tp-tempo",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"transport",
						6
					],
					"destination": [
						"tp-state",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"transport",
						7
					],
					"destination": [
						"tp-ticks",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"this-device",
						0
					],
					"destination": [
						"boot-trig",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"boot-trig",
						2
					],
					"destination": [
						"msg-init",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"boot-trig",
						1
					],
					"destination": [
						"msg-one",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"boot-trig",
						0
					],
					"destination": [
						"open-delay",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"msg-one",
						0
					],
					"destination": [
						"metro",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"metro",
						0
					],
					"destination": [
						"tick-trig",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tick-trig",
						1
					],
					"destination": [
						"transport",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tick-trig",
						0
					],
					"destination": [
						"msg-tick",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"note-pre",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tp-res",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tp-tempo",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tp-state",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tp-ticks",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"msg-init",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"msg-tick",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"ui-calib",
						0
					],
					"destination": [
						"calib-pre",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"calib-pre",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"core",
						1
					],
					"destination": [
						"st-route",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"st-route",
						0
					],
					"destination": [
						"st-set0",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"st-set0",
						0
					],
					"destination": [
						"ui-s1",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"st-route",
						1
					],
					"destination": [
						"st-set1",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"st-set1",
						0
					],
					"destination": [
						"ui-s2",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"st-route",
						2
					],
					"destination": [
						"st-set2",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"st-set2",
						0
					],
					"destination": [
						"ui-s3",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"core",
						0
					],
					"destination": [
						"stage",
						1
					]
				}
			},
			{
				"patchline": {
					"source": [
						"pctl",
						0
					],
					"destination": [
						"stage",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"msg-open",
						0
					],
					"destination": [
						"pctl",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"open-delay",
						0
					],
					"destination": [
						"msg-open",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"ui-open",
						0
					],
					"destination": [
						"open-trig",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"open-trig",
						0
					],
					"destination": [
						"msg-open",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"stage",
						0
					],
					"destination": [
						"web-route",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"web-route",
						0
					],
					"destination": [
						"ui-pre",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"ui-pre",
						0
					],
					"destination": [
						"core",
						0
					]
				}
			}
		],
		"dependency_cache": [
			{
				"name": "tq_device.js",
				"bootpath": ".",
				"patcherrelativepath": ".",
				"type": "TEXT",
				"implicit": 1
			},
			{
				"name": "tq_core.js",
				"bootpath": ".",
				"patcherrelativepath": ".",
				"type": "TEXT",
				"implicit": 1
			}
		],
		"latency": 0,
		"project": {
			"version": 1,
			"creationdate": 3590052786,
			"modificationdate": 3590052786,
			"viewrect": [
				0,
				0,
				300,
				500
			],
			"autoorganize": 1,
			"hideprojectwindow": 1,
			"showdependencies": 1,
			"autolocalize": 0,
			"contents": {
				"patchers": {}
			},
			"layout": {},
			"searchpath": {},
			"detailsvisible": 0,
			"amxdtype": 1835887981,
			"readonly": 0,
			"devpathtype": 0,
			"devpath": ".",
			"sortmode": 0,
			"viewmode": 0
		},
		"autosave": 0
	}
}
