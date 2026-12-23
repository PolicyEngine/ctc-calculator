"""The endpoint gives the model numbers and refuses other text."""

import policyengine_us
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import modal_app

REQUEST = {"year": 2024, "isMarried": True, "childAges": [5, 12], "earnings": 30_000}


@pytest.fixture
def given_to_the_model(monkeypatch):
    """The households the endpoint builds a simulation from."""
    received = []

    class Simulation:
        default_tax_benefit_system_instance = (
            policyengine_us.Simulation.default_tax_benefit_system_instance
        )

        def __init__(self, situation):
            received.append(situation)

        def calculate(self, variable, period):
            return [0]

    monkeypatch.setattr(policyengine_us, "Simulation", Simulation)
    return received


def post(**changes):
    """Post a request to the endpoint, as a FastAPI route like Modal's."""
    api = FastAPI()

    @api.post("/")
    def endpoint(data: dict) -> dict:
        return modal_app.calculate.local(data)

    client = TestClient(api, raise_server_exceptions=False)
    return client.post("/", json=REQUEST | changes)


def test_an_ordinary_request_is_unchanged(given_to_the_model):
    assert post().json() == {"ctc": 0, "year": 2024}
    assert given_to_the_model == [
        modal_app.create_situation(True, [5, 12], 30_000, 2024)
    ]


@pytest.mark.parametrize("changes", [{"earnings": "30000"}, {"childAges": ["5", 12]}])
def test_number_text_reaches_the_model_as_a_number(given_to_the_model, changes):
    assert post(**changes).status_code == 200
    assert given_to_the_model == [
        modal_app.create_situation(True, [5, 12], 30_000, 2024)
    ]


@pytest.mark.parametrize("text", ["abc", "12 apples", "1,200", "nan", ""])
@pytest.mark.parametrize(
    ("field", "place"),
    [
        ("earnings", "people/adult/employment_income/2024"),
        ("childAges", "people/child_1/age/2024"),
    ],
)
def test_other_text_is_refused_before_the_model(given_to_the_model, field, place, text):
    response = post(**{field: [5, text] if field == "childAges" else text})
    assert response.status_code == 400
    assert response.json() == {
        "detail": f"Value at `{place}` must be a number, but it is text."
    }
    assert given_to_the_model == []


def test_a_year_given_as_text_comes_back_as_it_was_sent(given_to_the_model):
    assert post(year="2024").json() == {"ctc": 0, "year": "2024"}


@pytest.mark.parametrize("year", ["abc", "", "1,200", "2024-06"])
def test_text_that_is_not_a_year_is_refused(given_to_the_model, year):
    response = post(year=year)
    assert response.status_code == 400
    assert response.json() == {"detail": "`year` must be a year, such as 2026."}
    assert given_to_the_model == []


@pytest.mark.parametrize("ages", ["12", 5, None])
def test_child_ages_must_be_a_list(given_to_the_model, ages):
    response = post(childAges=ages)
    assert response.status_code == 400
    assert response.json() == {"detail": "`childAges` must be a list of ages."}
    assert given_to_the_model == []
