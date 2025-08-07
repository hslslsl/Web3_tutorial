const{DECIMAL, INITIAL_ANSWER} = require("../helper-hardhat-config")
const { developmentChains } = require("../helper-hardhat-config")


module.exports = async({getNamedAccounts, deployments}) => {

    if(developmentChains.includes(network.name)){

        const firstAccount = (await getNamedAccounts()).firstAccount
        const deploy = deployments.deploy

        await deploy("MockV3Aggregator", {
            from: firstAccount,
            args: [DECIMAL, INITIAL_ANSWER],
            log: true

        })
    }else {
        console.log("enviroment is not local, mock contract deployment is skipped...")
    }
}

module.exports.tags = ["all", "mock"]