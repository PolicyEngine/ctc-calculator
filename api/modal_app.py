from pathlib import Path

import modal

app = modal.App("ctc-calculator")

# requirements.txt pins every package, so a new deploy can't change an answer.
image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install_from_requirements(
        str(Path(__file__).with_name("requirements.txt"))
    )
    .add_local_python_source("number_inputs")
)

DEFAULT_AGE = 40


def create_situation(is_married: bool, child_ages: list[int], earnings: int, year: int) -> dict:
    situation = {
        "people": {
            "adult": {
                "age": {year: DEFAULT_AGE},
                "employment_income": {year: earnings},
            },
        },
        "families": {"family": {"members": ["adult"]}},
        "marital_units": {"marital_unit": {"members": ["adult"]}},
        "tax_units": {
            "tax_unit": {
                "members": ["adult"],
                "tax_unit_itemizes": {year: False},
            }
        },
        "households": {
            "household": {"members": ["adult"], "state_code": {year: "TX"}}
        },
    }

    for i, age in enumerate(child_ages):
        child_id = f"child_{i}"
        situation["people"][child_id] = {"age": {year: age}}
        for unit in ["families", "tax_units", "households"]:
            situation[unit][list(situation[unit].keys())[0]]["members"].append(child_id)

    if is_married:
        situation["people"]["spouse"] = {"age": {year: DEFAULT_AGE}}
        for unit in ["families", "marital_units", "tax_units", "households"]:
            situation[unit][list(situation[unit].keys())[0]]["members"].append("spouse")

    return situation


def child_tax_credit(is_married: bool, child_ages: list[int], earnings: int, year: int) -> float:
    """The credit the family gets: what lowers its income tax, plus what is refunded."""
    from policyengine_us import Simulation

    from number_inputs import read_number_inputs

    situation = read_number_inputs(
        create_situation(is_married, child_ages, earnings, year),
        Simulation.default_tax_benefit_system_instance,
    )
    return float(Simulation(situation=situation).calculate("ctc_value", year)[0])


@app.function(image=image, timeout=120)
@modal.fastapi_endpoint(method="POST")
def calculate(data: dict) -> dict:
    from fastapi import HTTPException
    from policyengine_core.periods import period

    from number_inputs import NumberInputError

    is_married = data.get("isMarried", False)
    child_ages = data.get("childAges", [5])
    earnings = data.get("earnings", 50000)
    year = data.get("year", 2024)

    try:
        is_year = period(year).unit == "year"
    except ValueError:
        is_year = False
    if not is_year:
        raise HTTPException(400, "`year` must be a year, such as 2026.")
    if not isinstance(child_ages, list):
        raise HTTPException(400, "`childAges` must be a list of ages.")
    try:
        ctc = child_tax_credit(is_married, child_ages, earnings, year)
    except NumberInputError as error:
        raise HTTPException(400, str(error)) from error

    return {"ctc": ctc, "year": year}
