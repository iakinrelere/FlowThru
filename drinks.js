
const API_URL = "http://localhost:3000/api/orders";

const drinksDiv = document.getElementById("drink-orders");

let isLoading = false;
let isUpdating = false;

async function loadDrinkOrders() {

    if (isLoading || isUpdating) return;

    isLoading = true;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        if (isUpdating) return;

        drinksDiv.innerHTML = "";

        const drinkOrders = orders.filter(function(order) {
            return (
                order.status === "Submitted" ||
                order.status === "Stored" ||
                order.status === "Sent to Pickup"
            ) &&
            order.order_type === "Drive-Thru" &&
            (order.lane === 1 || order.lane === 2) &&
            !order.drinks_ready &&
            order.items.some(function(item) {
                return item.category === "Drinks";
            });
        });

        if (drinkOrders.length === 0) {
            drinksDiv.textContent = "No pending drink orders.";
            return;
        }

        drinkOrders.forEach(function(order) {

            let drinkItems = order.items.filter(function(item) {
                return item.category === "Drinks";
            });

            let div = document.createElement("div");

            let heading = document.createElement("h3");
            heading.textContent = "Customer: " + order.customer_name;

            let items = document.createElement("p");
            items.textContent = "Drinks: " + drinkItems.map(function(item) {
                return item.name;
            }).join(", ");

            let lane = document.createElement("p");
            lane.textContent = "Lane: " + order.lane;

            let status = document.createElement("p");
            status.textContent = "Order Status: " + order.status;

            let button = document.createElement("button");
            button.textContent = "Mark Drinks Ready";

            button.onclick = async function() {

                if (isUpdating) return;

                isUpdating = true;
                button.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/drinks-ready`,
                        {
                            method: "PATCH"
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not update order");
                    }

                    alert("Drinks marked as ready!");

                } catch (error) {
                    console.error(error);
                    alert("Could not update drinks status.");
                    button.disabled = false;

                } finally {
                    isUpdating = false;
                    loadDrinkOrders();
                }
            };

            div.appendChild(heading);
            div.appendChild(items);
            div.appendChild(lane);
            div.appendChild(status);
            div.appendChild(button);
            div.appendChild(document.createElement("hr"));

            drinksDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        drinksDiv.textContent = "Could not load drink orders.";

    } finally {
        isLoading = false;
    }
}

loadDrinkOrders();

// Automatically refresh every 3 seconds
setInterval(loadDrinkOrders, 3000);
