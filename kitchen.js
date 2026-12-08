
const API_URL = "http://localhost:3000/api/orders";

const kitchenDiv = document.getElementById("kitchen-orders");

let isLoading = false;

async function loadKitchenOrders() {
    if (isLoading) return;

    isLoading = true;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        kitchenDiv.innerHTML = "";

        const kitchenOrders = orders.filter(function(order) {
            return (
                order.status === "Submitted" ||
                order.status === "Stored" ||
                order.status === "Sent to Pickup"
            ) &&
            !order.food_ready &&
            order.items.some(function(item) {
                return item.category === "Food";
            });
        });

        if (kitchenOrders.length === 0) {
            kitchenDiv.textContent = "No pending food orders.";
            return;
        }

        kitchenOrders.forEach(function(order) {

            let foodItems = order.items.filter(function(item) {
                return item.category === "Food";
            });

            let div = document.createElement("div");

            let heading = document.createElement("h3");
            heading.textContent = "Customer: " + order.customer_name;

            let items = document.createElement("p");
            items.textContent = "Items: " + foodItems.map(function(item) {
                return item.name;
            }).join(", ");

            let type = document.createElement("p");
            type.textContent = "Order Type: " + order.order_type;

            let status = document.createElement("p");
            status.textContent = "Order Status: " + order.status;

            let button = document.createElement("button");
            button.textContent = "Mark Food Ready";

            button.onclick = async function() {

                button.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/food-ready`,
                        {
                            method: "PATCH"
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not update order");
                    }

                    alert("Food marked as ready!");

                    loadKitchenOrders();

                } catch (error) {
                    console.error(error);
                    alert("Could not update food status.");
                    button.disabled = false;
                }
            };

            div.appendChild(heading);
            div.appendChild(items);
            div.appendChild(type);
            div.appendChild(status);
            div.appendChild(button);
            div.appendChild(document.createElement("hr"));

            kitchenDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        kitchenDiv.textContent = "Could not load kitchen orders.";
    }  finally {
        isLoading = false;
    }
}

loadKitchenOrders();

// Automatically refresh every 3 seconds
setInterval(loadKitchenOrders, 3000);
