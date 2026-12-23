"""Made-up households give the results the deployed API gave on 2026-12-23.

These need the versions in requirements.txt, which are the ones it runs.
"""

import json
from importlib.metadata import version
from pathlib import Path

import pytest

import modal_app

CASES = json.loads(Path(__file__).with_name("deployed_results.json").read_text())


def test_the_model_is_the_deployed_one():
    assert version("policyengine-us") == "1.565.0"


@pytest.mark.parametrize("case", CASES)
def test_results_match_the_deployed_api(case):
    result = modal_app.calculate.local(case["request"])
    assert result == pytest.approx(case["response"], rel=1e-6, abs=0.01)
