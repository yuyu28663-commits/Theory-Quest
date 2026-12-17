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
      80,
      90,
      1280,
      764
    ],
    "boxes": [
      {
        "box": {
          "id": "lb",
          "maxclass": "newobj",
          "text": "loadbang",
          "patching_rect": [
            20,
            40,
            60,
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
          "id": "dl",
          "maxclass": "newobj",
          "text": "delay 850",
          "patching_rect": [
            20,
            70,
            70,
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
          "id": "probe",
          "maxclass": "newobj",
          "text": "js max38_probe.js",
          "patching_rect": [
            20,
            110,
            145,
            22
          ],
          "numinlets": 2,
          "numoutlets": 2,
          "outlettype": [
            "",
            ""
          ]
        }
      },
      {
        "box": {
          "id": "dev",
          "maxclass": "newobj",
          "text": "js tq_device.js",
          "patching_rect": [
            20,
            160,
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
          "id": "panelpre",
          "maxclass": "newobj",
          "text": "prepend panel",
          "patching_rect": [
            200,
            200,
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
          "id": "web",
          "maxclass": "jweb",
          "patching_rect": [
            20,
            300,
            640,
            360
          ],
          "numinlets": 1,
          "numoutlets": 1,
          "outlettype": [
            ""
          ],
          "rendermode": 1,
          "presentation": 1,
          "presentation_rect": [
            0,
            0,
            1280,
            720
          ]
        }
      },
      {
        "box": {
          "id": "webpre",
          "maxclass": "newobj",
          "text": "prepend web",
          "patching_rect": [
            300,
            680,
            80,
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
          "id": "route",
          "maxclass": "newobj",
          "text": "route ui",
          "patching_rect": [
            20,
            680,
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
          "id": "uipre",
          "maxclass": "newobj",
          "text": "prepend ui",
          "patching_rect": [
            20,
            710,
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
          "id": "start",
          "maxclass": "message",
          "text": "start",
          "numinlets": 2,
          "numoutlets": 1,
          "outlettype": [
            ""
          ],
          "fontsize": 17,
          "patching_rect": [
            175,
            45,
            107,
            29
          ],
          "presentation": 1,
          "presentation_rect": [
            15,
            729,
            107,
            29
          ]
        }
      },
      {
        "box": {
          "id": "stop",
          "maxclass": "message",
          "text": "stop",
          "numinlets": 2,
          "numoutlets": 1,
          "outlettype": [
            ""
          ],
          "fontsize": 17,
          "patching_rect": [
            300,
            45,
            107,
            29
          ],
          "presentation": 1,
          "presentation_rect": [
            140,
            729,
            107,
            29
          ]
        }
      },
      {
        "box": {
          "id": "setlabel",
          "maxclass": "newobj",
          "text": "prepend set",
          "numinlets": 1,
          "numoutlets": 1,
          "outlettype": [
            ""
          ],
          "patching_rect": [
            400,
            115,
            90,
            22
          ]
        }
      },
      {
        "box": {
          "id": "label",
          "maxclass": "comment",
          "text": "M38 Standalone Max - loading stage...",
          "numinlets": 1,
          "numoutlets": 0,
          "fontsize": 15,
          "patching_rect": [
            410,
            155,
            450,
            28
          ],
          "presentation": 1,
          "presentation_rect": [
            265,
            729,
            1000,
            28
          ]
        }
      }
    ],
    "lines": [
      {
        "patchline": {
          "source": [
            "lb",
            0
          ],
          "destination": [
            "dl",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "dl",
            0
          ],
          "destination": [
            "probe",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "probe",
            0
          ],
          "destination": [
            "dev",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "dev",
            0
          ],
          "destination": [
            "web",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "dev",
            0
          ],
          "destination": [
            "probe",
            1
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "dev",
            1
          ],
          "destination": [
            "panelpre",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "panelpre",
            0
          ],
          "destination": [
            "probe",
            1
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "web",
            0
          ],
          "destination": [
            "webpre",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "webpre",
            0
          ],
          "destination": [
            "probe",
            1
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "web",
            0
          ],
          "destination": [
            "route",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "route",
            0
          ],
          "destination": [
            "uipre",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "uipre",
            0
          ],
          "destination": [
            "dev",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "start",
            0
          ],
          "destination": [
            "probe",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "stop",
            0
          ],
          "destination": [
            "probe",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "probe",
            1
          ],
          "destination": [
            "setlabel",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "setlabel",
            0
          ],
          "destination": [
            "label",
            0
          ]
        }
      }
    ],
    "title": "TQ M38 Standalone Check",
    "openinpresentation": 1,
    "toolbarvisible": 0,
    "enablehscroll": 0,
    "enablevscroll": 0,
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
      },
      {
        "name": "max38_probe.js",
        "bootpath": ".",
        "patcherrelativepath": ".",
        "type": "TEXT",
        "implicit": 1
      },
      {
        "name": "max38_inputs.js",
        "bootpath": ".",
        "patcherrelativepath": ".",
        "type": "TEXT",
        "implicit": 1
      }
    ]
  }
}
