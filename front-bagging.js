
const API_URL = "http://localhost:3000/api/orders";

const baggingDiv = document.getElementById("front-bagging-orders");

let isLoading = false;
let isUpdating = false;

async function loadFrontBaggingOrders() {

    if (isLoading || isUpdating) return;

    isLoading = true;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        if (isUpdating) return;

        baggingDiv.innerHTML = "";

        const baggingOrders = orders.filter(function(order) {
            return (
                order.order_type === "Dine-In" ||
                order.order_type === "Carryout"
            ) &&
            order.status !== "Completed" &&
            !order.front_bagged &&
            order.items.some(function(item) {
                return item.category === "Food";
            });
        });

        if (baggingOrders.length === 0) {
            baggingDiv.textContent = "No front counter food orders to bag.";
            return;
        }

        baggingOrders.forEach(function(order) {

            let foodItems = order.items.filter(function(item) {
                return item.category === "Food";
            });

            let div = document.createElement("div");

            let heading = document.createElement("h3");
            heading.textContent = "Customer: " + order.customer_name;

            let type = document.createElement("p");
            type.textContent = "Order Type: " + order.order_type;

            let items = document.createElement("p");
            items.textContent = "Food Items: " +
                foodItems.map(function(item) {
                    return item.name;
                }).join(", ");

            let readiness = document.createElement("p");
            readiness.textContent = "Food Status: " +
                (order.food_ready ? "Ready" : "Preparing");

            let button = document.createElement("button");
            button.textContent = "Mark as Bagged";
            button.disabled = !order.food_ready;

            button.onclick = async function() {

                if (isUpdating) return;

                isUpdating = true;
                button.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/front-bagged`,
                        {
                            method: "PATCH"
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not bag order");
                    }

                    alert("Front order marked as bagged!");

                } catch (error) {
                    console.error(error);
                    alert("Could not update front bagging status.");
                    button.disabled = !order.food_ready;

                } finally {
                    isUpdating = false;
                    loadFrontBaggingOrders();
                }
            };

            div.appendChild(heading);
            div.appendChild(type);
            div.appendChild(items);
            div.appendChild(readiness);
            div.appendChild(button);
            div.appendChild(document.createElement("hr"));

            baggingDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        baggingDiv.textContent = "Could not load front bagging orders.";

    } finally {
        isLoading = false;
    }
}

loadFrontBaggingOrders();

// Automatically refresh every 3 seconds
setInterval(loadFrontBaggingOrders, 3000);
